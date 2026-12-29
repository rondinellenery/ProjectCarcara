export const skills = Object.fromEntries(
  "Strength Fitness Sprinting Lightfoot Nimble Sneak Axe Blunt SmallBlunt LongBlade SmallBlade Spear Maintenance Aiming Reloading Woodwork Cooking Farming Doctor Electricity Mechanics Tailoring MetalWelding Blacksmith Melting Masonry Pottery Glassmaking Carving FlintKnapping Butchering Husbandry Fishing Trapping PlantScavenging Tracking"
    .split(" ")
    .map((k, i) => [
      k,
      "Força|Condicionamento|Corrida|Passos leves|Agilidade|Furtividade|Machado|Contundentes longas|Contundentes curtas|Lâminas longas|Lâminas curtas|Lanças|Manutenção|Pontaria|Recarga|Carpintaria|Culinária|Agricultura|Primeiros socorros|Eletricidade|Mecânica|Costura|Soldagem|Ferraria|Fundição|Alvenaria|Cerâmica|Vidro|Entalhe|Lascamento de pedras|Açougue|Criação de animais|Pesca|Armadilhas|Coleta|Rastreamento".split(
        "|",
      )[i],
    ]),
);
