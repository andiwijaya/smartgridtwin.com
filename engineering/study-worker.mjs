import {capacity} from './integrated.mjs';
import {execute} from './decision.mjs';
const controller=new AbortController();
self.onmessage=async({data})=>{
  if(data.abort){controller.abort();return}
  const options={signal:controller.signal,progress:(n,m)=>postMessage({progress:[n,m]})};
  try{
    const value=data.revision?await execute(data.revision,{...data.options,...options}):
      await capacity(data.input,data.id,data.range,options);
    postMessage({value});
  }catch(e){postMessage({error:e.message})}
};
