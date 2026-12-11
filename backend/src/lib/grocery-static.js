// Fallback weekly list by diet, scaled to the calorie target. Used without an AI key.
function staticGrocery({ diet, calories }) {
  const k = calories >= 2600 ? 1.3 : calories <= 1800 ? 0.8 : 1;
  const q = (n, unit) => `${Math.round(n * k * 10) / 10} ${unit}`;
  const veg = diet === 'veg' || diet === 'vegan' || diet === 'jain';
  const items = [
    ['Rice or millets', q(2, 'kg'), 'Grains'], ['Whole wheat atta', q(2, 'kg'), 'Grains'], ['Rolled oats', q(1, 'kg'), 'Grains'],
    ['Toor or moong dal', q(1, 'kg'), 'Protein'], ['Chana or rajma', q(0.5, 'kg'), 'Protein'],
    ['Onions', '1 kg', 'Vegetables'], ['Tomatoes', '1 kg', 'Vegetables'], ['Spinach or methi', '4 bunches', 'Vegetables'],
    ['Mixed seasonal vegetables', '2 kg', 'Vegetables'], ['Bananas', '1 dozen', 'Fruit'], ['Seasonal fruit', '1.5 kg', 'Fruit'],
    ['Peanuts or almonds', '250 g', 'Nuts & seeds'], ['Cooking oil', '500 ml', 'Pantry'], ['Ginger, garlic, chillies', '1 pack each', 'Pantry'],
  ];
  if (diet !== 'vegan') items.push(['Curd', q(2, 'kg'), 'Dairy'], ['Milk', q(5, 'L'), 'Dairy'], ['Paneer', q(0.6, 'kg'), 'Protein']);
  else items.push(['Tofu', q(1, 'kg'), 'Protein'], ['Soy chunks', '500 g', 'Protein'], ['Soy milk', '3 L', 'Dairy']);
  if (!veg) items.push(['Eggs', q(30, 'pcs'), 'Protein'], ['Chicken breast', q(1.5, 'kg'), 'Protein']);
  if (diet === 'eggetarian') items.push(['Eggs', q(30, 'pcs'), 'Protein']);
  if (diet === 'jain') return items.filter(([n]) => !/Onion|garlic/i.test(n)).map(([name, qty, category]) => ({ name, qty, category }));
  return items.map(([name, qty, category]) => ({ name, qty, category }));
}

module.exports = { staticGrocery };
