function costume(outfit, id, name, price, cut, base, wet, light, trim, shade = light) {
  const stockings = cut === 'apron' || cut === 'tutu' || id === 'swan' || id === 'sailor';
  const leggings = {
    back: wet, front: stockings ? '#edd5df' : base, light: stockings ? '#fff6ef' : light,
    shoes: { wet, base, light, trim },
  };
  return { outfit, id, name, price, cut, base, wet, light, trim, shade, leggings };
}

// outfit is the permanent save / multiplayer ID. The array controls display order only.
export const CITY_OUTFITS = [
  costume(5, 'bunny', 'Bunny Ballet', 5, 'tutu', '#f485ac', '#a44171', '#ffc6d7', '#fff5e7'),
  costume(6, 'cat', 'Velvet Kitten', 6, 'pleats', '#46415e', '#241e39', '#8079a1', '#ff96c7', '#fa91c2'),
  costume(7, 'strawberry', 'Berry Picnic', 5, 'apron', '#db3557', '#882139', '#ff8290', '#fff0cb'),
  costume(8, 'frog', 'Rainy Ribbit', 4, 'coat', '#7fcf67', '#286657', '#c7f48b', '#ffdc60'),
  costume(9, 'sailor', 'Sailor Bow', 5, 'pleats', '#365799', '#192d64', '#d1edff', '#ff566e'),
  costume(10, 'moth', 'Moon Moth', 9, 'petals', '#9d80d8', '#493572', '#ead3ff', '#ffdf8f'),
  costume(11, 'honeybee', 'Honeybee', 6, 'stripes', '#ffb735', '#583242', '#ffe798', '#fff8d8'),
  costume(12, 'witch', 'Lilac Witch', 8, 'gown', '#533986', '#271c4b', '#c294fa', '#ffcb5f'),
  costume(13, 'teddy', 'Teddy Toast', 4, 'romper', '#b87549', '#653945', '#f8bb72', '#ffebc6'),
  costume(14, 'pearl', 'Pearl Tide', 8, 'petals', '#27b7bf', '#205880', '#9ef4e4', '#ffdfec'),
  costume(15, 'fox', 'Fennec Fox', 7, 'coat', '#e57936', '#863b36', '#ffbd61', '#fff0d1'),
  costume(16, 'daisy', 'Daisy Day', 5, 'apron', '#f7bd45', '#9d5634', '#ffe693', '#fffadb'),
  costume(17, 'axolotl', 'Axolotl', 7, 'romper', '#ff9fbb', '#ba416c', '#ffd3ca', '#fff6e9'),
  costume(18, 'duck', 'Puddle Duck', 5, 'coat', '#ffca3b', '#c46725', '#fff59f', '#fffbee'),
  costume(19, 'starlight', 'Starry PJs', 4, 'stripes', '#587ad1', '#313566', '#9ccfff', '#ffeb86'),
  costume(20, 'jelly', 'Jelly Bell', 8, 'tutu', '#b069cd', '#6f419f', '#ffaff1', '#99fffc'),
  costume(21, 'rose', 'Rose Tea', 6, 'gown', '#ba264e', '#681837', '#ff7385', '#ffedda'),
  costume(22, 'clover', 'Tiny Sprout', 4, 'overalls', '#55bf91', '#255d59', '#aceda0', '#fff7ba'),
  costume(23, 'mushroom', 'Mushroom', 5, 'overalls', '#e04837', '#82333b', '#ff8a53', '#fff2cd'),
  costume(24, 'swan', 'Swan Queen', 9, 'gown', '#e4ecff', '#827cae', '#ffffff', '#ffcc58'),

  { outfit: 1, id: 'sun-court', name: 'Sun Court', price: 6, shade: '#eb765a', pants: 1,
    base: '#d6473e', wet: '#812c46', light: '#ff9961', trim: '#ffdb76' },
  { outfit: 2, id: 'oasis', name: 'Oasis', price: 6, shade: '#58e4c1', pants: 3,
    base: '#36bca9', wet: '#146575', light: '#93edce', trim: '#fff4cf' },
  { outfit: 3, id: 'midnight', name: 'Midnight', price: 8, shade: '#b9a6fa', pants: 4,
    base: '#5955ae', wet: '#2d295f', light: '#ae8de7', trim: '#b3f1ff' },
  { outfit: 4, id: 'eclipse', name: 'Eclipse silk', price: 0, earned: true, shade: '#50b8a2', pants: 3,
    base: '#143446', wet: '#31063c', light: '#44e4ce', trim: '#ffcf60' },
];

export const CITY_OUTFIT_BY_ID = new Map(CITY_OUTFITS.map(item => [item.outfit, item]));
