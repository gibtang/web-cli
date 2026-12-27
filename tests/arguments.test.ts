import {describe,it,expect} from 'vitest';
import {convertArguments,InputError,executionResponse,type OptionSpec} from '../src/arguments';
const opts:OptionSpec[]=[{dest:'message',flags:['--message'],type:'str',repeated:false,action:null,required:true,default:null},{dest:'count',flags:['--count'],type:'int',repeated:false,action:null,required:false,default:null},{dest:'tag',flags:['--tag'],type:'str',repeated:true,action:'append',required:false,default:null},{dest:'active',flags:['--active'],type:'bool',repeated:false,action:'store_true',required:false,default:false}];
describe('argument conversion',()=>{
 it('preserves Unicode, quotes, backslashes, line breaks, and repeats as direct argv elements',()=>{
  const values={message:'café 🚀 東京 “quote” \\ arrow →\r\nnext',count:9,tag:['étiquette','🚀','-flaglike'],active:true};
  expect(convertArguments(opts,values)).toEqual(['--message',values.message,'--count','9','--tag','étiquette','--tag','🚀','--tag=-flaglike','--active']);
 });
 it('rejects unknown keys, wrong types, missing required values, and scalar repeated inputs',()=>{expect(()=>convertArguments(opts,{message:'ok',unknown:1})).toThrow(InputError);expect(()=>convertArguments(opts,{message:2})).toThrow(InputError);expect(()=>convertArguments(opts,{})).toThrow(InputError);expect(()=>convertArguments(opts,{message:'ok',tag:'single'})).toThrow(InputError);});
 it('maps completed CLI errors to HTTP 200 result shape',()=>expect(executionResponse({exitCode:2,stdout:'',stderr:'usage'})).toEqual({status:200,body:{exit_code:2,stdout:'',stderr:'usage'}}));
});
