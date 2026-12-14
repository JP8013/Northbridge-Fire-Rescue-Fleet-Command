import { APPARATUS_MODELS } from '../data/apparatus.js';
import { SELLER_LIVERIES } from '../data/liveries.js';
import { isAerial, isBrush, isCommandSuv, isEngine, isHazMat, isTanker } from './format.js';

function rollUpfitForCategory(category) {
  if (isBrush(category)) return Math.random() < 0.48 ? 'offroad-turret' : 'standard';
  if (isHazMat(category)) return Math.random() < 0.5 ? 'command-mast' : 'standard';
  if (isCommandSuv(category)) return Math.random() < 0.52 ? 'tactical-command' : 'standard';
  return 'standard';
}

export function generateMarketListings(currentYear) {
  const listings = [];
  const count = 6;
  const engines = APPARATUS_MODELS.filter((m) => isEngine(m.category));
  const aerials = APPARATUS_MODELS.filter((m) => isAerial(m.category));
  const ambs = APPARATUS_MODELS.filter((m) => m.category === 'ambulance');
  const specialty = APPARATUS_MODELS.filter(
    (m) => isBrush(m.category) || isTanker(m.category) || isHazMat(m.category) || isCommandSuv(m.category)
  );
  const categoryPools = [APPARATUS_MODELS, engines, aerials, ambs, specialty, specialty.length > 0 ? specialty : APPARATUS_MODELS];

  for (let i = 0; i < count; i++) {
    const pool = categoryPools[i] || APPARATUS_MODELS;
    const m = pool[Math.floor(Math.random() * pool.length)];
    const isDemo = i === 0;
    const seller = SELLER_LIVERIES[Math.floor(Math.random() * SELLER_LIVERIES.length)];
    const upfitOption = rollUpfitForCategory(m.category);
    const isLight = m.category === 'ambulance' || isCommandSuv(m.category);

    if (isDemo) {
      const demoPrice = Math.max(35000, Math.round((m.baseCost * 0.94) / 5000) * 5000);
      listings.push({
        id: `mkt-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
        listingType: 'Stock Demo',
        sellerName: `${m.brand} Factory Demo`,
        modelId: m.id,
        brand: m.brand,
        model: m.model,
        category: m.category,
        categoryLabel: m.categoryLabel,
        year: currentYear,
        condition: 98,
        mileage: 1800,
        runs: 0,
        price: demoPrice,
        deliveryMonths: isCommandSuv(m.category) ? 1 : 2,
        pumpGpm: m.defaultPump,
        tankGal: m.defaultTank,
        aerialHeight: m.aerialHeight,
        upfitOption,
        cabStyle: isLight || isBrush(m.category) ? m.chassis : '10" Raised Roof',
        bodyMaterial: m.brand === 'Seagrave' ? '304L Stainless Steel' : 'Extruded Aluminum',
        durability: m.durability,
        maintFactor: m.maintFactor,
        sellerLivery: seller
      });
    } else {
      const age = isLight
        ? 3 + Math.floor(Math.random() * 5)
        : isBrush(m.category)
        ? 5 + Math.floor(Math.random() * 7)
        : 7 + Math.floor(Math.random() * 11);
      const cond = Math.max(40, Math.min(86, Math.round(90 - age * 2.5 + (Math.random() * 12 - 6))));
      const miles = isLight
        ? age * 14500
        : isBrush(m.category)
        ? age * 3600
        : age * 5600;
      const estRuns = isLight
        ? Math.round(age * 1150 + (Math.random() * 320 - 160))
        : isBrush(m.category)
        ? Math.round(age * 340 + (Math.random() * 120 - 60))
        : isAerial(m.category) || isTanker(m.category) || isHazMat(m.category)
        ? Math.round(age * 480 + (Math.random() * 160 - 80))
        : Math.round(age * 740 + (Math.random() * 240 - 120));
      const dep = Math.max(0.2, 1 - age * 0.05) * (0.76 + (cond / 100) * 0.34);
      const minPrice = isCommandSuv(m.category) ? 28000 : isBrush(m.category) ? 45000 : 55000;
      const price = Math.max(minPrice, Math.round((m.baseCost * dep) / 5000) * 5000);

      listings.push({
        id: `mkt-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
        listingType: 'Used Municipal',
        sellerName: seller.dept,
        modelId: m.id,
        brand: m.brand,
        model: m.model,
        category: m.category,
        categoryLabel: m.categoryLabel,
        year: currentYear - age,
        condition: cond,
        mileage: miles,
        runs: Math.max(180, estRuns),
        price,
        deliveryMonths: 0,
        pumpGpm: m.defaultPump,
        tankGal: m.defaultTank,
        aerialHeight: m.aerialHeight,
        upfitOption,
        cabStyle: isLight || isBrush(m.category) ? m.chassis : age > 12 ? 'Flat Roof Cab' : '10" Raised Roof',
        bodyMaterial: m.brand === 'Seagrave' ? '304L Stainless Steel' : 'Extruded Aluminum',
        durability: m.durability,
        maintFactor: m.maintFactor,
        sellerLivery: seller
      });
    }
  }
  return listings;
}
