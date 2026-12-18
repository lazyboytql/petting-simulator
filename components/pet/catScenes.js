const folder = "/textures/scenes";

function scene(file, name, accent, paper, ground, light) {
  return {
    plate: `${folder}/${file}.webp`,
    name,
    accent,
    paper,
    ground,
    light,
  };
}

export const CAT_SCENES = {
  orange: {
    plate: "/textures/breeds-v2/linen.webp",
    name: "Nắng trên vải lanh",
    accent: "#9c482a",
    paper: "#f1e5d4",
    ground: "#bea789",
    light: [1, 1, 1],
  },
  "british-longhair": scene("sage-knit", "Chăn xanh xô thơm", "#41604d", "#e8ece0", "#a9b89b", [1, 1.018, .99]),
  "british-shorthair": scene("blue-check", "Ô cửa ngày mây", "#375c7d", "#e4ebf1", "#a2b5c9", [.99, 1.005, 1.024]),
  ragdoll: scene("rose-throw", "Góc chăn hồng", "#8d4d64", "#f3e6e8", "#caa4af", [1.02, .997, 1.012]),
  siamese: scene("rain-window", "Mưa bên cửa sổ", "#31656b", "#e1edeb", "#73949a", [.985, 1.019, 1.026]),
  "maine-coon": scene("moss-cabin", "Chiều trong nhà gỗ", "#546238", "#ebeada", "#929577", [1.022, 1.012, .98]),
  persian: scene("pearl-duvet", "Giường chăn trắng", "#836849", "#f5eee3", "#d6c5ad", [1.015, 1.007, .995]),
  bengal: scene("clay-rug", "Nắng màu đất nung", "#97482d", "#f4e3db", "#b77b63", [1.035, 1.004, .984]),
  "scottish-fold": scene("lavender-pillow", "Đệm sofa oải hương", "#6b5486", "#ede7f3", "#ad9ebc", [.998, .991, 1.026]),
};
