import type {Env} from './store';
export async function inspectSource(env:Env,source:string):Promise<unknown>{
 if(new TextEncoder().encode(source).length>1_000_000)throw new Error('source exceeds 1 MiB');
 const stub=env.RUNNER.get(env.RUNNER.idFromName(crypto.randomUUID()));
 return stub.inspect(source);
}
