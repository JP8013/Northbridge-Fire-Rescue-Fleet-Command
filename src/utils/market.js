import { APPARATUS_MODELS } from '../data/apparatus.js';
import { SELLER_LIVERIES } from '../data/liveries.js';
import { isAerial, isEngine } from './format.js';

export function generateMarketListings(currentYear) {
  const listings = [];
  const count = 6;
  const engines = APPARATUS_MODELS.filter((m) => isEngine(m.category));
  const aerials = APPARATUS_MODELS.filter((m) => isAerial(m.category));
  const ambs = APPARATUS_MODELS.filter((m) => m.category === 'ambulance');
  const categoryPools = [APPARATUS_MODELS, engines, aerials, ambs, engines, APPARATUS_MODELS];

  for (let i = 0; i < count; i++) {
    const pool = categoryPools[i] || APPARATUS_MODELS;
    const m = pool[Math.floor(Math.random() * pool.length)];
    const isDemo = i === 0;
    const seller = SELLER_LIVERIES[Math.floor(Math.random() * SELLER_LIVERIES.length)];

    if (isDemo) {
      const demoPrice = Math.round((m.baseCost * 0.94) / 5000) * 5000;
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
        deliveryMonths: 2,
        pumpGpm: m.defaultPump,
        tankGal: m.defaultTank,
        aerialHeight: m.aerialHeight,
        cabStyle: m.category === 'ambulance' ? m.chassis : '10" Raised Roof',
        bodyMaterial: m.brand === 'Seagrave' ? '304L Stainless Steel' : 'Extruded Aluminum',
        durability: m.durability,
        maintFactor: m.maintFactor,
        sellerLivery: seller
      });
    } else {
      const age = m.category === 'ambulance' ? 4 + Math.floor(Math.random() * 5) : 7 + Math.floor(Math.random() * 11);
      const cond = Math.max(40, Math.min(84, Math.round(90 - age * 2.5 + (Math.random() * 12 - 6))));
      const miles = m.category === 'ambulance' ? age * 15500 : age * 5800;
      const estRuns =
        m.category === 'ambulance'
          ? Math.round(age * 1350 + (Math.random() * 400 - 200))
          : isAerial(m.category)
          ? Math.round(age * 520 + (Math.random() * 180 - 90))
          : Math.round(age * 740 + (Math.random() * 240 - 120));
      const dep = Math.max(0.2, 1 - age * 0.05) * (0.76 + (cond / 100) * 0.34);
      const price = Math.max(45000, Math.round((m.baseCost * dep) / 5000) * 5000);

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
        runs: Math.max(250, estRuns),
        price,
        deliveryMonths: 0,
        pumpGpm: m.defaultPump,
        tankGal: m.defaultTank,
        aerialHeight: m.aerialHeight,
        cabStyle: m.category === 'ambulance' ? m.chassis : age > 12 ? 'Flat Roof Cab' : '10" Raised Roof',
        bodyMaterial: m.brand === 'Seagrave' ? '304L Stainless Steel' : 'Extruded Aluminum',
        durability: m.durability,
        maintFactor: m.maintFactor,
        sellerLivery: seller
      });
    }
  }
  return listings;
}
