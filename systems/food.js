export const foods = [
  {id:"pate", name:"Pate", weight:55},
  {id:"soup", name:"Súp thưởng", weight:30},
  {id:"rice", name:"Cơm", weight:15},
];

export function drawFood(random=Math.random) {
  let ticket=random()*foods.reduce((sum,item)=>sum+item.weight,0);
  for(const item of foods){
    ticket-=item.weight;
    if(ticket<0)return item;
  }
  return foods.at(-1);
}
