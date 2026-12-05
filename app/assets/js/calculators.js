(function (global) {
  'use strict';

  const AEGIS = (global.AEGIS = global.AEGIS || {});

  function updateChlorine() {
    const vol = parseFloat(document.getElementById('calcWaterVol')?.value) || 0;
    const unit = document.getElementById('calcWaterUnit')?.value || 'L';
    const pct = parseFloat(document.getElementById('calcBleachPct')?.value) || 6;
    const clarity = document.getElementById('calcWaterClarity')?.value || 'clear';
    const temp = document.getElementById('calcWaterTemp')?.value || 'normal';
    const out = document.getElementById('outChlorine');
    if (!out) return;

    const C = AEGIS.WATER_CHLORINATION || {
      dropMl: 0.05,
      refPct: 6.0,
      dropsPerGalClear: 8,
      dropsPerGalCloudy: 16,
      dropsPerLiterClear: 2,
      dropsPerLiterCloudy: 4,
      waitClearMin: 30,
      waitColdMin: 60
    };

    if (vol <= 0 || pct <= 0) {
      out.textContent = 'Enter a positive water volume and bleach concentration.';
      return;
    }

    // Shared EPA/CDC dosing (A1): 2 drops/L (8 drops/gal) clear at 6%, doubled if cloudy; scaled by refPct / pct
    const baseDrops = unit === 'gal'
      ? (clarity === 'cloudy' ? C.dropsPerGalCloudy : C.dropsPerGalClear) * vol
      : (clarity === 'cloudy' ? C.dropsPerLiterCloudy : C.dropsPerLiterClear) * vol;
    const drops = Math.max(1, Math.round(baseDrops * (C.refPct / pct)));
    const ml = drops * C.dropMl;
    const waitMin = temp === 'cold' ? C.waitColdMin : C.waitClearMin;
    const tempNote = temp === 'cold' ? 'cold water <10°C/50°F' : 'normal temp >=10°C/50°F';
    const preFilterNote = clarity === 'cloudy' ? 'Pre-filter cloudy water through cloth/sand first. ' : '';
    out.textContent =
      `Add ${drops} drops (${ml.toFixed(2)} mL, assuming ${C.dropMl} mL/drop; droppers vary) of ${pct}% unscented plain NaOCl. ` +
      `Stir and wait ${waitMin} min (${tempNote}; must have faint chlorine odor). ` +
      `${preFilterNote}Potency drops with age; chlorine does not reliably kill Cryptosporidium.`;
  }

  function updateORS() {
    const liters = parseFloat(document.getElementById('calcOrsLiters')?.value) || 0;
    const out = document.getElementById('outORS');
    if (!out) return;
    if (liters <= 0) {
      out.textContent = 'Enter target liters > 0.';
      return;
    }
    const sugarTsp = (6 * liters).toFixed(1);
    const sugarG = (25.2 * liters).toFixed(1);
    const saltTsp = (0.5 * liters).toFixed(2);
    const saltG = (2.9 * liters).toFixed(1);
    out.textContent = `To ${liters} L purified water: ${sugarTsp} level tsp (${sugarG} g) sugar + ${saltTsp} level tsp (${saltG} g) salt. Taste must be <= tears.`;
  }

  function updateSolar() {
    const wh = parseFloat(document.getElementById('calcSolarWh')?.value) || 0;
    const sunHrs = parseFloat(document.getElementById('calcSunHrs')?.value) || 4;
    const days = parseFloat(document.getElementById('calcAutonomyDays')?.value) || 2;
    const sysV = parseFloat(document.getElementById('calcSysV')?.value) || 12;
    const chem = document.getElementById('calcBatChem')?.value || 'lifepo4';
    const out = document.getElementById('outSolar');
    if (!out) return;
    if (wh <= 0 || sunHrs <= 0) {
      out.textContent = 'Enter positive load and sun hours.';
      return;
    }
    const dod = chem === 'lifepo4' ? 0.8 : 0.5;
    const pvWatts = Math.ceil((wh * 1.25) / sunHrs);
    const bankWh = (wh * days) / dod;
    const bankAh = Math.ceil(bankWh / sysV);
    const mpptAmps = Math.ceil((pvWatts / sysV) * 1.25);
    out.textContent = `PV Array: >= ${pvWatts} W | Battery: ${bankAh} Ah @ ${sysV}V (${Math.round(bankWh)} Wh, ${Math.round(dod * 100)}% DoD) | MPPT >= ${mpptAmps} A`;
  }

  function updateDipole() {
    const mhz = parseFloat(document.getElementById('calcRfMhz')?.value) || 0;
    const out = document.getElementById('outDipole');
    if (!out) return;
    if (mhz <= 0) {
      out.textContent = 'Enter frequency in MHz > 0.';
      return;
    }
    const totalFt = 468 / mhz;
    const legFt = totalFt / 2;
    const totalM = totalFt * 0.3048;
    const legM = legFt * 0.3048;
    out.textContent = `Total Wire: ${totalFt.toFixed(2)} ft (${totalM.toFixed(2)} m) | Each Leg: ${legFt.toFixed(2)} ft (${legM.toFixed(2)} m)`;
  }

  function updateCanning() {
    const altFt = parseFloat(document.getElementById('calcAltFt')?.value) || 0;
    const out = document.getElementById('outCanning');
    if (!out) return;
    // Boiling point drops ~1.8°F per 1,000 ft
    const boilF = 212 - (altFt / 1000) * 1.8;
    const boilC = (boilF - 32) * (5 / 9);
    let dialPsi = 11;
    let weightedPsi = 10;
    if (altFt > 2000 && altFt <= 4000) { dialPsi = 12; weightedPsi = 15; }
    else if (altFt > 4000 && altFt <= 6000) { dialPsi = 13; weightedPsi = 15; }
    else if (altFt > 6000 && altFt <= 8000) { dialPsi = 14; weightedPsi = 15; }
    else if (altFt > 8000) { dialPsi = 15; weightedPsi = 15; }
    const boilMin = altFt > 6500 ? 3 : 1;
    out.textContent = `Water Boils: ${boilF.toFixed(1)}°F (${boilC.toFixed(1)}°C) | Safe Boil Time: ${boilMin} min | Low-Acid Canning: ${dialPsi} PSI (dial) / ${weightedPsi} PSI (weighted)`;
  }

  AEGIS.initCalculators = function () {
    const ids = [
      'calcWaterVol', 'calcWaterUnit', 'calcBleachPct', 'calcWaterClarity', 'calcWaterTemp',
      'calcOrsLiters',
      'calcSolarWh', 'calcSunHrs', 'calcAutonomyDays', 'calcSysV', 'calcBatChem',
      'calcRfMhz',
      'calcAltFt'
    ];
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', refreshAll);
        el.addEventListener('change', refreshAll);
      }
    });
    refreshAll();
  };

  function refreshAll() {
    updateChlorine();
    updateORS();
    updateSolar();
    updateDipole();
    updateCanning();
  }
})(window);
