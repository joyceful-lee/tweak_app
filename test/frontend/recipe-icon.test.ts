import {expect,it} from 'vitest';
import {recipeIcon} from '../../src/recipe-icon';
const dish=(name:string,description='')=>({name,description,best:null});
it('uses relevant Google icons for food, coffee, drinks and desserts',()=>{
  expect(recipeIcon(dish('Iced latte'))).toBe('coffee');
  expect(recipeIcon(dish('Peach iced tea'))).toBe('local_cafe');
  expect(recipeIcon(dish('Mango smoothie'))).toBe('local_drink');
  expect(recipeIcon(dish('Lemon cheesecake'))).toBe('cake');
  expect(recipeIcon(dish('Strawberry ice cream'))).toBe('icecream');
  expect(recipeIcon(dish('Chicken soup'))).toBe('soup_kitchen');
});
it('identifies compound dishes before their incidental ingredients',()=>{
  expect(recipeIcon(dish('Coffee cake'))).toBe('cake');
  expect(recipeIcon(dish('Milk bread'))).toBe('bakery_dining');
  expect(recipeIcon(dish('Chicken ramen'))).toBe('ramen_dining');
  expect(recipeIcon(dish('Chai-spiced cookies'))).toBe('cake');
});
it('prefers the recipe name and falls back to descriptive metadata without matching word fragments',()=>{
  expect(recipeIcon({...dish('Vanilla latte','Serve with cookies'),best:{tags:['dessert']} as never})).toBe('coffee');
  expect(recipeIcon({...dish('Grandma’s favorite'),best:{tags:['dessert']} as never})).toBe('cake');
  expect(recipeIcon(dish('Family recipe','A warming noodle dish.'))).toBe('ramen_dining');
  expect(recipeIcon(dish('Steak'))).toBe('kebab_dining');
  expect(recipeIcon(dish('Spice rub'))).toBe('restaurant');
});
