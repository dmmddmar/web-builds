export const CUISINES = {
  italian: {
    title: 'Траттория',
    dishes: [
      { key: 'pizza', title: 'Пицца', name: 'пицца', color: 0xe5492b, recipe: 'Рецепт пиццы', focus: 'Пиццерия', perks: ['Каменная печь', 'Тонкое тесто'] },
      { key: 'spaghetti', title: 'Спагетти', name: 'спагетти', color: 0xf6d36b, recipe: 'Рецепт спагетти', focus: 'Паста-бар', perks: ['Домашние фрикадельки', 'Томатный соус'] },
      { key: 'lasagna', title: 'Лазанья', name: 'лазанья', color: 0xf2a33a, recipe: 'Рецепт лазаньи', focus: 'Лазаньерия', perks: ['Свежее тесто', 'Соус бешамель', 'Пармезан'] },
      { key: 'risotto', title: 'Ризотто', name: 'ризотто', color: 0xf3e3a8, recipe: 'Рецепт ризотто', focus: 'Ризоттерия', perks: ['Рис арборио', 'Белые грибы', 'Сливочное масло'] },
      { key: 'tiramisu', title: 'Тирамису', name: 'тирамису', color: 0x8a5a3c, recipe: 'Рецепт тирамису', focus: 'Кондитерская', perks: ['Маскарпоне', 'Свежий эспрессо'] },
    ],
  },
};

export const CUISINE_ID = 'italian';
export const CUISINE = CUISINES[CUISINE_ID];
