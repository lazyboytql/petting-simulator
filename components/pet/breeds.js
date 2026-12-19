import { CAT_SCENES } from "./catScenes.js";

const coatLengths = {
  "british-longhair":1.48, "british-shorthair":.85, ragdoll:1.32, siamese:.68,
  "maine-coon":1.55, persian:1.65, bengal:.72, "scottish-fold":.94,
};

// Individual game characters, not breed behavior predictions.
const traits={
  orange:["Tinh nghịch",1.04,0,"feather","Cần câu"],
  "british-longhair":["Điềm tĩnh",.86,-2,"brush","Chải lông"],
  "british-shorthair":["Độc lập",.94,3,"head","Vuốt đầu"],
  ragdoll:["Quấn người",.9,-4,"cheeks","Vuốt má"],
  siamese:["Hiếu kỳ",1.15,2,"laser","Laser"],
  "maine-coon":["Thân thiện",1,-3,"mouse","Chuột giả"],
  persian:["Thư thả",.8,1,"box","Thùng carton"],
  bengal:["Hiếu động",1.24,4,"yarn","Bóng len"],
  "scottish-fold":["Dịu dàng",.96,-1,"back","Vuốt lưng"],
};

export const BREEDS = [
  { id: "orange", name: "Cam mướp", photo: "/textures/cat-orange.jpg", mask: "/textures/cat-mask.png", scene: CAT_SCENES.orange },
  // Shoulder, rear limit of the torso, width adjustment, tail radius and centerline.
  ...[
    ["british-longhair", "Anh lông dài", 29, 55, .17, 13, [[59,42],[64,49],[68,56],[68,63],[66,70],[63,75],[60,76]]],
    ["british-shorthair", "Anh lông ngắn", 27, 62, .19, 7, [[63,38],[69,45],[72,54],[72,62],[70,69],[67,74],[64,76]]],
    ["ragdoll", "Ragdoll", 29, 52, .17, 10, [[62,40],[67,46],[69,53],[68,61],[66,68],[62,73],[57,76]]],
    ["siamese", "Xiêm", 26, 61, .20, 5, [[64,36],[70,44],[73,52],[73,61],[72,69],[68,75],[64,78]]],
    ["maine-coon", "Maine Coon", 31, 51, .17, 12, [[61,40],[66,46],[67,53],[65,60],[63,67],[59,72],[55,75]]],
    ["persian", "Ba Tư", 30, 50, .15, 13, [[58,41],[64,47],[67,54],[66,62],[63,68],[59,73],[55,76]]],
    ["bengal", "Bengal", 26, 61, .20, 5, [[64,43],[70,46],[73,51],[74,60],[72,68],[68,74],[63,77],[60,75]]],
    ["scottish-fold", "Tai cụp Scotland", 28, 58, .18, 8, [[62,42],[68,48],[71,55],[71,62],[68,68],[65,73],[60,75]]],
  ].map(([id, name, shoulder, rear, fullness, tailRadius, spine]) => ({
    id,
    name,
    spine,
    shoulder, rear, fullness,
    tailRadius,
    coatLength: coatLengths[id],
    photo: `/textures/breeds-v2/${id}.webp`,
    mask: `/textures/breeds-v2/${id}-mask.png`,
    scene: CAT_SCENES[id],
  })),
].map(breed=>{
  const [personality,speed,sensitivity,favorite,preference]=traits[breed.id];
  return {...breed,personality,speed,sensitivity,favorite,preference};
});
