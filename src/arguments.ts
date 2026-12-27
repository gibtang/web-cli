export interface OptionSpec {dest:string;flags:string[];type:"str"|"int"|"float"|"bool";repeated:boolean;action:string|null;required:boolean;default:unknown}
export class InputError extends Error {}
export function convertArguments(specs:OptionSpec[], input:unknown):string[] {
  if (!input || typeof input!=="object" || Array.isArray(input)) throw new InputError("JSON object required");
  const values=input as Record<string,unknown>; const known=new Set(specs.map(s=>s.dest));
  for(const key of Object.keys(values)) if(!known.has(key)) throw new InputError(`Unknown option: ${key}`);
  const args:string[]=[];
  for(const spec of specs){
    const present=Object.prototype.hasOwnProperty.call(values,spec.dest); let value=present?values[spec.dest]:spec.default;
    if(!present && spec.required) throw new InputError(`Missing required option: ${spec.dest}`);
    if(value===undefined || value===null) continue;
    const flag=spec.flags.find(f=>f.startsWith("--")) ?? spec.flags[spec.flags.length-1];
    if(spec.type==="bool"){
      if(typeof value!=="boolean") throw new InputError(`${spec.dest} must be boolean`);
      if(spec.action==="store_false" ? !value : value) args.push(flag);
      continue;
    }
    const repeated=spec.repeated;
    if(repeated&&!Array.isArray(value)) throw new InputError(`${spec.dest} must be an array`);
    const vals=repeated?value as unknown[]:[value];
    for(const item of vals){
      if(spec.type==="str" && typeof item!=="string") throw new InputError(`${spec.dest} must be a string`);
      if(spec.type==="int" && !(typeof item==="number" && Number.isSafeInteger(item))) throw new InputError(`${spec.dest} must be an integer`);
      if(spec.type==="float" && !(typeof item==="number" && Number.isFinite(item))) throw new InputError(`${spec.dest} must be a finite number`);
      const text=String(item);
      if(text.startsWith('-')) args.push(`${flag}=${text}`);
      else args.push(flag,text);
    }
  }
  return args;
}
export function executionResponse(result:{exitCode:number;stdout:string;stderr:string}) {return {status:200,body:{exit_code:result.exitCode,stdout:result.stdout,stderr:result.stderr}};}
export const OUTPUT_LIMIT=256*1024;
