export const load=(k,f)=>{try{const v=localStorage.getItem("petting:"+k);return v?JSON.parse(v):f}catch{return f}};
export const save=(k,v)=>{try{localStorage.setItem("petting:"+k,JSON.stringify(v))}catch{}};
