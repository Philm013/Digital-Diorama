/**
 * On which lands the places of work find the room they need, as measured by tools/room.mjs: for each country the least land
 * (m, its shorter side) on which each of them does at least every other time, and the least on which it did every time; 0: on none.
 * It holds for the form of land a country has by nature.
 */
export const ROOM: Record<string, { land: string; room: Record<string, [most: number, sure: number]> }> = {
  vale: { land: 'valley', room: { camp: [192, 192], quarry: [256, 256], solar: [192, 192], wind: [192, 192], marina: [512, 512], landing: [256, 256], airfield: [256, 256], depot: [384, 384], 'stone-works': [384, 384], 'robot-farm': [256, 256], fort: [256, 384], relief: [256, 384], 'forward-base': [512, 512] } },
  woods: { land: 'hills', room: { timber: [256, 256], camp: [192, 192], landing: [384, 384], quarry: [256, 256], marina: [512, 512], wind: [192, 256], solar: [192, 192], airfield: [256, 384], depot: [256, 384], 'stone-works': [384, 384], relief: [256, 256], 'forward-base': [512, 512] } },
  glen: { land: 'mountains', room: { camp: [192, 192], landing: [192, 192], wind: [256, 256], quarry: [384, 384], timber: [384, 512], marina: [256, 384], relief: [384, 512] } },
  alps: { land: 'mountains', room: { camp: [256, 384], timber: [512, 0], landing: [256, 256], quarry: [384, 384], solar: [256, 384], marina: [256, 384], airfield: [512, 512], relief: [512, 0] } },
  mediterranean: { land: 'hills', room: { solar: [192, 192], camp: [192, 192], quarry: [256, 256], fort: [192, 256], 'stone-works': [384, 384], wind: [192, 192], airfield: [256, 256], depot: [384, 512], relief: [256, 256] } },
  rockies: { land: 'mountains', room: { timber: [384, 0], camp: [256, 256], landing: [192, 192], quarry: [384, 384], airfield: [512, 0], marina: [256, 384], wind: [256, 384], relief: [512, 0] } },
  boreal: { land: 'hills', room: { timber: [256, 256], landing: [192, 384], airfield: [256, 256], camp: [192, 192], marina: [384, 384], base: [192, 192], quarry: [256, 256], wind: [192, 256], relief: [192, 256] } },
  prairie: { land: 'plains', room: { wind: [192, 192], airfield: [256, 256], 'robot-farm': [192, 192], camp: [192, 192], solar: [192, 192], depot: [256, 256], relief: [192, 192], 'stone-works': [384, 384], quarry: [256, 256], 'forward-base': [384, 384] } },
  sonora: { land: 'canyon', room: { quarry: [256, 256], solar: [192, 192], camp: [192, 192], airfield: [256, 256], 'stone-works': [384, 384], depot: [256, 256], relief: [256, 256], 'forward-base': [384, 384] } },
  bayou: { land: 'wetland', room: { landing: [192, 192], marina: [256, 384] } },
  arctic: { land: 'coast', room: { base: [192, 192], harbour: [192, 256], airfield: [256, 512], quarry: [256, 256], relief: [256, 512] } },
  savanna: { land: 'plains', room: { camp: [192, 192], airfield: [256, 256], solar: [192, 192], quarry: [256, 256], relief: [192, 192], marina: [512, 512] } },
  sahara: { land: 'dunes', room: { solar: [192, 192], airfield: [256, 256], relief: [192, 192], camp: [192, 192] } },
  amazon: { land: 'plains', room: { airfield: [256, 256], landing: [192, 192], timber: [256, 256], marina: [512, 512], relief: [256, 256], base: [192, 192] } },
  jungle: { land: 'hills', room: { quarry: [256, 256], landing: [256, 384], timber: [256, 256], camp: [192, 192], solar: [192, 192], marina: [384, 512], relief: [256, 384], 'stone-works': [384, 512] } },
  bamboo: { land: 'mountains', room: { quarry: [384, 384], solar: [192, 256], camp: [192, 256], wind: [256, 256], relief: [384, 512], 'robot-farm': [384, 384] } },
  japan: { land: 'valley', room: { solar: [192, 192], camp: [192, 192], landing: [256, 256], 'robot-farm': [256, 384], timber: [256, 384], marina: [512, 512], quarry: [256, 256], relief: [384, 384] } },
  cliffs: { land: 'coast', room: { harbour: [192, 192], fort: [192, 512], camp: [192, 256], marina: [192, 192], wind: [256, 256], quarry: [256, 384], solar: [192, 192], airfield: [256, 512], relief: [256, 384], 'stone-works': [512, 512] } },
  caribbean: { land: 'island', room: { marina: [192, 192], harbour: [192, 192], fort: [384, 384], camp: [256, 256], airfield: [384, 512], solar: [192, 192], wind: [256, 256], relief: [384, 512] } },
};
