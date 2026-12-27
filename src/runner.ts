import {DurableObject} from 'cloudflare:workers';
import type {Env} from './store';
import {OUTPUT_LIMIT} from './arguments';
export interface RunResult {exitCode:number;stdout:string;stderr:string;elapsedMs:number;timedOut:boolean;truncated:boolean}
export class RunnerContainer extends DurableObject<Env>{
 async inspect(source:string):Promise<unknown>{const container=this.ctx.container;if(!container)throw new Error('container unavailable');try{if(container.running)await container.destroy();container.start({image:container.images.base,enableInternet:false,entrypoint:['sleep','infinity']});const p=await container.exec(['python3','/app/inspect_cli.py'],{stdin:'pipe',stdout:'pipe',stderr:'pipe'});const w=p.stdin?.getWriter();if(!w)throw new Error('container stdin unavailable');await w.write(new TextEncoder().encode(source));await w.close();const out=await p.output();if(out.exitCode!==0)throw new Error('script is not a supported argparse CLI');const parsed=JSON.parse(new TextDecoder().decode(out.stdout));if(!parsed||!Array.isArray(parsed.options))throw new Error('invalid inspection response');return parsed.options;}finally{await container.destroy();}}
 async run(source:string,args:string[],enableInternet:boolean,env:Record<string,string>):Promise<RunResult>{
  const container=this.ctx.container;if(!container)throw new Error('container unavailable');const started=Date.now();let timedOut=false,truncated=false;const abort=new AbortController();const timer=setTimeout(()=>{timedOut=true;abort.abort();void container.destroy();},30000);
  try{
   if(container.running)await container.destroy();container.start({image:container.images.base,enableInternet,entrypoint:['sleep','infinity']});
   const load=await container.exec(['python3','-c','import sys; open("/tmp/user.py","w").write(sys.stdin.read())'],{stdin:'pipe',stdout:'ignore',stderr:'ignore',signal:abort.signal});const input=load.stdin?.getWriter();if(!input)throw new Error('container stdin unavailable');await input.write(new TextEncoder().encode(source));await input.close();await load.exitCode;
   const process=await container.exec(['python3','/tmp/user.py',...args],{stdout:'pipe',stderr:'pipe',signal:abort.signal,env});const outReader=process.stdout?.getReader(),errReader=process.stderr?.getReader();if(!outReader||!errReader)throw new Error('container output unavailable');
   const output:{bytes:Uint8Array;stream:'stdout'|'stderr'}[]=[];let total=0;
   const drain=async(reader:ReadableStreamDefaultReader<Uint8Array>,stream:'stdout'|'stderr')=>{while(true){const {done,value}=await reader.read();if(done)break;const room=OUTPUT_LIMIT-total;if(value.byteLength>room){if(room>0)output.push({bytes:value.slice(0,room),stream});total=OUTPUT_LIMIT;truncated=true;abort.abort();void container.destroy();break;}output.push({bytes:value,stream});total+=value.byteLength;}};
   await Promise.all([drain(outReader,'stdout'),drain(errReader,'stderr')]);const exitCode=await process.exitCode;let stdout='',stderr='';for(const part of output){const text=new TextDecoder().decode(part.bytes);if(part.stream==='stdout')stdout+=text;else stderr+=text;}return {exitCode,stdout,stderr,elapsedMs:Date.now()-started,timedOut,truncated};
  }finally{clearTimeout(timer);await container.destroy();}
 }
}
