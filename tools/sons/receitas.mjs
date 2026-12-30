// De que gravação sai cada som do jogo. Pacote: "Horror SFX Free", de YourPalRob.
// Cada receita é uma lista de camadas: cut(arquivo, de, até, opções).

/** Efeitos curtos: [nome, camadas, opções da mistura]. */
export const shots = ({ cut }) => {
  const hits = (name, list, o = {}) => list.map(([from, at, more]) => cut(name, from, from + (more?.long ?? 0.12), { hit: true, fall: 0.05, ...o, ...more, at }));
  return {
    // --- objetos e botões
    torch: [[cut("Flashlight on", 0, 0.09, { rise: 0.0005, fall: 0.03, gain: 0.7 }), cut("Flashlight on", 0.205, 0.36, { hit: true, rise: 0.0005, fall: 0.1, at: 0.085 })], { drive: 1.5 }],
    latch: [[cut("switch", 0, 0.26, { hit: true, fall: 0.1 })]],
    keyA: [[cut("Typing", 0.14, 0.24, { hit: true })], { drive: 1.4 }],
    keyB: [[cut("Typing", 0.42, 0.5, { hit: true })], { drive: 1.4 }],
    keyC: [[cut("Typing", 0.81, 0.91, { hit: true })], { drive: 1.4 }],
    radio: [[cut("Radio_static", 3, 3.13, { rise: 0.004, fall: 0.02, hp: 350, gain: 0.8 }), cut("switch", 0, 0.1, { hit: true, at: 0.125, gain: 0.6 })]],
    staticA: [[cut("Radio_static", 6, 6.85, { hp: 250, rise: 0.004, fall: 0.35 })], { drive: 1.6 }],
    staticB: [[cut("Radio_static", 12.4, 13.1, { hp: 250, rise: 0.004, fall: 0.25, rate: 0.9 })], { drive: 1.6 }],
    // --- elétrica
    spark: [
      [
        cut("Gas Stove_lighting", 0.21, 0.36, { hit: true, gain: 1 }),
        cut("Gas Stove_lighting", 0.41, 0.52, { hit: true, gain: 0.8, at: 0.045, rate: 1.25 }),
        cut("Gas Stove_lighting", 0.59, 0.72, { hit: true, gain: 0.7, at: 0.12, rate: 0.85 }),
        cut("Can_crush_3", 0.27, 0.42, { hit: true, rate: 0.8, gain: 0.5, fall: 0.12 }),
        cut("Food_sizzling_5", 3.36, 3.86, { hp: 900, gain: 0.75, at: 0.02, fall: 0.3 }),
        cut("Food_sizzling_5", 3.72, 4.1, { hp: 1500, gain: 0.4, at: 0.16, fall: 0.25 }),
      ],
      { drive: 1.8 },
    ],
    tick: [[cut("Gas Stove_lighting", 0.98, 1.13, { hit: true, fall: 0.08 })]],
    // --- mecânica dos painéis
    wrench: [
      [
        cut("Door_squeeky_2", 0.28, 0.5, { rate: 1.1, gain: 0.55, rise: 0.02, fall: 0.06 }),
        cut("Metal scrape_scratch", 0.2, 0.34, { gain: 0.3, rise: 0.02, fall: 0.05 }),
        ...hits("Slow crank", [[0.32, 0.13], [0.55, 0.185]], { gain: 0.7, long: 0.08 }),
        cut("Can_clink_4", 0.02, 0.3, { hit: true, rate: 0.8, gain: 0.5, at: 0.185, fall: 0.15 }),
      ],
    ],
    ratchetA: [[...hits("Slow crank", [[0.21, 0]], { gain: 0.6, long: 0.08 }), ...hits("Door_handle_jiggle_checking if locked", [[0.29, 0]], { rate: 1.5, long: 0.07, fall: 0.04 })], { drive: 1.5 }],
    ratchetB: [[...hits("Slow crank", [[0.68, 0]], { gain: 0.6, long: 0.08 }), ...hits("Door_handle_jiggle_checking if locked", [[1.42, 0]], { rate: 1.6, long: 0.07, fall: 0.04 })], { drive: 1.5 }],
    gear: [
      [
        cut("Drawer_close_2", 0.75, 1.0, { hit: true, rate: 0.82, fall: 0.15 }),
        cut("Cabinet_shut", 0.03, 0.26, { hit: true, rate: 0.75, gain: 0.7, fall: 0.12 }),
        ...hits("Slow crank", [[0.44, 0.1]], { gain: 0.35 }),
      ],
      { drive: 1.4 },
    ],
    tapA: [hits("Metal_tapping", [[1.5, 0, { long: 0.3, fall: 0.2 }]], { lp: 5200 })],
    tapB: [hits("Metal_tapping", [[2.17, 0, { long: 0.22, fall: 0.15 }]], { lp: 5200 })],
    wet: [[cut("Gore_Wet_7", 0.0, 0.78, { fall: 0.12 })], { drive: 1.4 }],
    // --- portas e elevador
    door: [
      [
        cut("Car_door_opening", 0, 0.34, { gain: 0.6, fall: 0.12 }),
        cut("Air Compressor Stopping", 1.02, 1.3, { hp: 700, gain: 0.22, at: 0.05, rise: 0.02, fall: 0.2 }),
        cut("Garage door", 4, 5.32, { hp: 420, lp: 6500, rate: 1.22, gain: 0.34, at: 0.08, rise: 0.22, fall: 0.16 }),
        cut("Car_door_shutting", 0.04, 0.38, { hit: true, rate: 0.8, gain: 1, at: 0.995, fall: 0.2 }),
        cut("Fridge_close", 0.04, 0.3, { hit: true, rate: 0.9, gain: 0.7, at: 1.038, fall: 0.15 }),
      ],
    ],
    lift: [
      [
        cut("Metal_resonance", 0.1, 2.4, { rate: 0.85, gain: 0.8, fall: 1.4 }),
        cut("Garage door", 0.05, 2.5, { lp: 1500, hp: 60, gain: 0.6, rise: 0.1, fall: 1.2 }),
        cut("Car_door_shutting", 0.04, 0.38, { hit: true, rate: 0.62, gain: 0.7, fall: 0.25 }),
      ],
    ],
    strain: [
      [
        cut("Mechanical Moan and Creaking", 1.25, 3.4, { rise: 0.05, fall: 0.9 }),
        cut("Metal_twang", 0.04, 1.4, { hit: true, rate: 0.75, gain: 0.6, at: 0.56, fall: 0.8 }),
      ],
    ],
    // --- pancadas
    slam: [
      [
        cut("Car_door_shutting", 0.04, 0.38, { hit: true, rate: 0.58, gain: 1, fall: 0.25 }),
        cut("Cabinet_shut", 0.03, 0.3, { hit: true, rate: 0.6, gain: 0.7, fall: 0.2 }),
        cut("Can_crush_3", 0.27, 0.5, { hit: true, rate: 0.7, gain: 0.4, fall: 0.15 }),
        cut("Metal_twang", 0.04, 1.2, { hit: true, rate: 0.8, gain: 0.45, fall: 0.7 }),
      ],
      { drive: 1.8 },
    ],
    blow: [
      [
        cut("Metal_resonance", 0.12, 1.7, { hit: true, rate: 0.75, gain: 0.9, fall: 1.1 }),
        cut("Car_door_shutting", 0.04, 0.38, { hit: true, rate: 0.45, gain: 1, fall: 0.35 }),
        cut("Can_crush_3", 0.27, 0.6, { hit: true, rate: 0.55, gain: 0.45, fall: 0.3 }),
      ],
      { drive: 2 },
    ],
    wallA: [[cut("Door_knocking_quiet", 0.3, 0.62, { hit: true, rate: 0.78, fall: 0.2 }), cut("Fridge_close", 0.04, 0.25, { hit: true, rate: 0.8, gain: 0.5, fall: 0.1 })], { drive: 1.6 }],
    wallB: [[cut("Door_knocking_quiet", 0.63, 0.95, { hit: true, rate: 0.72, fall: 0.2 }), cut("Cabinet_shut", 0.03, 0.2, { hit: true, rate: 0.8, gain: 0.45, fall: 0.1 })], { drive: 1.6 }],
    fall: [
      [
        cut("Fridge_close", 0.04, 0.4, { hit: true, rate: 0.6, gain: 1, fall: 0.25 }),
        cut("Bag_searching", 0.15, 0.5, { hit: true, rate: 0.8, gain: 0.5, lp: 3200, fall: 0.2 }),
        cut("Cabinet_shut", 0.32, 0.5, { hit: true, rate: 0.7, gain: 0.5, at: 0.17, fall: 0.12 }),
      ],
      { drive: 1.6 },
    ],
    scuffA: [[cut("Bag_searching", 1.36, 1.72, { rate: 0.86, lp: 4200, rise: 0.04, fall: 0.16 })]],
    scuffB: [[cut("Bag_searching", 2.34, 2.7, { rate: 0.82, lp: 4200, rise: 0.04, fall: 0.16 })]],
    glass: [
      [
        cut("Door_knocking_quiet", 0.96, 1.28, { hit: true, rate: 0.85, lp: 1400, gain: 1, fall: 0.2 }),
        cut("Glass_random tapping", 1.47, 2.05, { hit: true, rate: 0.62, lp: 5200, gain: 0.3, fall: 0.4 }),
      ],
    ],
    // --- corrente, água e pano
    chainA: [
      [
        cut("Silverware_rustle_3", 0.06, 0.6, { rate: 0.62, gain: 1, fall: 0.2 }),
        cut("Keys_pick up", 0.3, 0.75, { rate: 0.55, gain: 0.5, fall: 0.2 }),
        ...hits("Metal_tapping", [[0.27, 0.03], [0.84, 0.14], [1.6, 0.27]], { rate: 0.8, gain: 0.45 }),
      ],
      { drive: 1.4 },
    ],
    chainB: [
      [
        cut("Silverware_rustle_2", 0.03, 0.36, { rate: 0.6, gain: 1, fall: 0.25 }),
        cut("Keys_pick up", 0.62, 1.1, { rate: 0.6, gain: 0.55, at: 0.1, fall: 0.2 }),
        ...hits("Metal_tapping", [[3.12, 0.02], [3.48, 0.11], [3.95, 0.21]], { rate: 0.75, gain: 0.4 }),
      ],
      { drive: 1.4 },
    ],
    drain: [
      [
        cut("Air pump_2", 0.05, 0.9, { rate: 0.6, lp: 3000, gain: 0.7, fall: 0.3 }),
        cut("Liquid_slosh", 0.05, 1.2, { rate: 0.75, lp: 2600, gain: 1, rise: 0.05, fall: 0.4 }),
      ],
    ],
    pull: [
      [
        cut("Bag_searching", 0.6, 0.8, { rise: 0.05, gain: 0.25, lp: 5000 }),
        cut("Velcro", 0.6, 0.76, { hit: true, gain: 1, at: 0.165, fall: 0.05 }),
        cut("switch", 0, 0.14, { hit: true, gain: 0.6, at: 0.25, fall: 0.08 }),
        cut("Coin Flip_4", 0.02, 0.09, { hit: true, gain: 0.2, at: 0.3 }),
      ],
    ],
    stow: [[cut("Bag_searching", 0.8, 1.12, { hit: true, lp: 5200, rise: 0.03, fall: 0.14 })]],
    yank: [
      [
        cut("Zipper up", 0.06, 0.32, { rate: 0.95, gain: 0.6, rise: 0.02, fall: 0.05 }),
        cut("Can_clink_4", 0.02, 0.5, { hit: true, rate: 0.75, gain: 1, at: 0.31, fall: 0.25 }),
        cut("Fridge_close", 0.04, 0.2, { hit: true, rate: 0.9, gain: 0.6, at: 0.31, fall: 0.1 }),
      ],
    ],
    // --- mortes
    step: [[cut("Fridge_close", 0.04, 0.4, { hit: true, rate: 0.55, gain: 1, fall: 0.2 }), cut("Can_crush_3", 0.27, 0.42, { hit: true, rate: 0.6, gain: 0.35, fall: 0.12 })], { drive: 1.8 }],
    paw: [[cut("Footsteps_ running", 0.34, 0.5, { hit: true, rate: 0.8, gain: 0.8, fall: 0.08 }), cut("Can_clink_4", 0.02, 0.16, { hit: true, rate: 0.62, gain: 0.5, fall: 0.1 })], { drive: 1.5 }],
    swingA: [[cut("Swoosh_3", 0, 0.17, { rate: 0.52, fall: 0.1 })]],
    swingB: [[cut("woosh_5", 0, 0.2, { rate: 0.55, rise: 0.02, fall: 0.15 })]],
    crunchA: [
      [
        cut("Bend and snap_2", 1.23, 1.42, { hit: true, rate: 0.85, gain: 1, fall: 0.1 }),
        ...hits("Bend and snap_2", [[0.3, 0.035], [0.35, 0.062], [0.45, 0.09], [0.55, 0.13]], { gain: 0.6, rate: 0.7, long: 0.04, fall: 0.02 }),
        cut("Gore_Wet_7", 0.5, 0.78, { rate: 0.9, gain: 0.55, fall: 0.12 }),
      ],
      { drive: 2 },
    ],
    crunchB: [
      [
        cut("Bend and snap_2", 1.23, 1.4, { hit: true, rate: 0.7, gain: 1, fall: 0.1 }),
        cut("Can_crush_3", 0.27, 0.42, { hit: true, rate: 1.1, gain: 0.45, at: 0.03, fall: 0.08 }),
        cut("Gore_Wet_4", 0.44, 0.75, { rate: 0.85, gain: 0.6, at: 0.02, fall: 0.15 }),
      ],
      { drive: 2 },
    ],
    biteA: [[cut("Bite", 0.15, 0.42, { hit: true, gain: 1, fall: 0.1 }), cut("Gore_Wet_4", 0.03, 0.34, { hit: true, gain: 0.55, at: 0.02, fall: 0.15 })], { drive: 2 }],
    biteB: [[cut("Bite", 0.21, 0.45, { hit: true, gain: 1, rate: 0.88, fall: 0.1 }), cut("Gore_Wet_7", 0.12, 0.42, { gain: 0.6, rate: 0.9, at: 0.01, fall: 0.15 })], { drive: 2 }],
    blade: [
      [
        cut("Metal scrape_scratch", 0.36, 0.62, { rate: 1.1, gain: 0.6, rise: 0.004, fall: 0.1 }),
        cut("Silverware_rustle_2", 0.05, 0.36, { hit: true, gain: 0.7, fall: 0.2 }),
        cut("Cutting board_chop_4", 0.18, 0.6, { hit: true, gain: 0.8, fall: 0.25 }),
      ],
    ],
    bulb: [[cut("switch", 0, 0.12, { hit: true, rate: 0.8, gain: 1, fall: 0.06 }), cut("Glass_random tapping", 2.45, 2.6, { hit: true, rate: 1.3, gain: 0.25, fall: 0.1 })]],
    creakA: [[cut("Door_squeeky_2", 0.02, 0.55, { rate: 0.72, rise: 0.02, fall: 0.2 })]],
    creakB: [[cut("Drawer_squeeky_open_2", 0.24, 0.8, { rate: 0.85, rise: 0.02, fall: 0.2 })], { drive: 1.3 }],
    rip: [[cut("Velcro", 0.2, 0.75, { rate: 0.8, gain: 0.7, rise: 0.01, fall: 0.12 }), cut("Gore_Ripping_5", 0.62, 1.3, { gain: 1, rise: 0.02, fall: 0.15 })], { drive: 1.8 }],
    lock: [
      [
        cut("Door_handle_jiggle_checking if locked", 0.29, 0.42, { hit: true, rate: 0.75, gain: 0.9, fall: 0.06 }),
        cut("Car_door_opening", 0.0, 0.3, { rate: 0.7, gain: 0.8, at: 0.055, fall: 0.15 }),
        cut("Fridge_close", 0.04, 0.4, { hit: true, rate: 0.6, gain: 0.8, at: 0.06, fall: 0.25 }),
      ],
      { drive: 1.5 },
    ],
    air: [[cut("Air pump x3", 0.46, 0.74, { rise: 0.02, fall: 0.12, hp: 250 }), cut("Hiss", 0.3, 0.72, { hp: 900, gain: 0.35, rise: 0.05, fall: 0.2 })]],
    saw: [[cut("Drill starting", 0.05, 0.95, { rate: 1.45, hp: 220, rise: 0.05, fall: 0.08 })]],
    gears: [
      Array.from({ length: 7 }, (_, i) => {
        const at = i * 0.079 - 0.004 * i * i,
          odd = i % 2;
        return [
          ...hits("Slow crank", [[[0.21, 0.32, 0.44, 0.55, 0.68, 0.79, 0.21][i], at]], { rate: odd ? 0.62 : 0.74, gain: 0.5, long: 0.07 }),
          ...hits("Metal_tapping", [[[1.5, 2.17, 3.12, 3.48, 1.5, 2.17, 3.12][i], at]], { rate: odd ? 1.05 : 1.35, gain: odd ? 0.8 : 1, long: 0.06, fall: 0.04 }),
        ];
      }).flat(),
      { drive: 1.5 },
    ],
    // --- assombrações
    crack: [
      [
        ...hits("Bend and snap_2", [[0.18, 0], [0.3, 0.03], [0.35, 0.055], [0.45, 0.085], [0.55, 0.105]], { rate: 0.75, gain: 0.7, long: 0.05, fall: 0.03 }),
        cut("Bend and snap_2", 1.23, 1.42, { hit: true, rate: 1, gain: 1, at: 0.14, fall: 0.1 }),
      ],
      { drive: 1.6 },
    ],
    nailA: [[...hits("Metal_random tapping", [[0.43, 0], [1.45, 0.028]], { rate: 0.9, long: 0.08 }), cut("Fridge_close", 0.04, 0.16, { hit: true, gain: 0.45, at: 0.034, fall: 0.06 })]],
    nailB: [[...hits("Metal_random tapping", [[2.25, 0], [3.05, 0.024]], { rate: 0.82, long: 0.08 }), cut("Fridge_close", 0.04, 0.16, { hit: true, gain: 0.45, at: 0.03, rate: 1.1, fall: 0.06 })]],
    scratch: [
      [
        ...[[0.52, 0], [0.8, 0.09], [1.14, 0.17], [1.4, 0.26]].map(([from, at], i) => cut("Writing", from, from + 0.13, { rate: 0.95, hp: 500, gain: 1 - i * 0.12, at, rise: 0.01, fall: 0.05 })),
        cut("Metal scrape_scratch", 0.1, 0.45, { hp: 1800, gain: 0.3, rise: 0.05, fall: 0.15 }),
      ],
    ],
    gaspA: [[cut("Gasp", 0.03, 0.8, { rate: 0.92, fall: 0.25 })]],
    gaspB: [[cut("Gasp_3", 0.02, 0.6, { rate: 0.88, fall: 0.2 })]],
    giggleA: [[cut("Child laugh", 0, 1.35, { fall: 0.4 })]],
    giggleB: [[cut("Child laugh_7", 0, 0.98, { fall: 0.15 })]],
    // O ar cresce e passa em 0,5 s (RUSH, em shelf.ts).
    rush: [
      [
        cut("woosh_5", 0.03, 0.26, { rate: 0.46, flip: true, rise: 0.42, fall: 0.004, gain: 0.7 }),
        cut("woosh_5", 0, 0.26, { rate: 0.7, fall: 0.2, at: 0.46 }),
        cut("woosh", 0, 0.32, { rate: 0.6, gain: 0.8, fall: 0.3, at: 0.445 }),
      ],
    ],
    // --- câmeras de segurança e luzes que se apagam
    servo: [
      [
        cut("Drill starting", 0.06, 0.98, { rate: 1.9, hp: 260, lp: 5200, gain: 0.7, rise: 0.04, fall: 0.07 }),
        cut("switch", 0, 0.14, { hit: true, rate: 0.8, gain: 0.6, at: 0.46, fall: 0.08 }),
      ],
    ],
    lampOut: [
      [
        cut("Car_door_shutting", 0.04, 0.38, { hit: true, rate: 0.7, gain: 0.8, fall: 0.25 }),
        cut("switch", 0, 0.26, { hit: true, rate: 0.6, gain: 0.8, fall: 0.1 }),
        cut("Metal_twang", 0.04, 1.0, { hit: true, rate: 0.7, gain: 0.4, fall: 0.7 }),
      ],
      { drive: 1.6 },
    ],
    // --- avisos e viradas
    riser: [[cut("Suspenseful pitch increase", 5.55, 6.41, { rate: 1.9, rise: 0.05, fall: 0.03, hp: 120 })]],
    stinger: [[cut("Stinger", 0, 2.26, { fall: 0.8 })]],
    lost: [[cut("Piano_stinger_dissonent", 0.03, 3.6, { hit: true, fall: 1.6 })]],
    won: [[cut("Harmonized Tone_Pleasant but Spooky", 0.02, 4.4, { hit: true, fall: 1.8 })]],
  };
};

/** Fundos e sons distantes: [camadas, opções, emenda de volta em segundos]. */
export const beds = ({ cut }) => ({
  vent: [[cut("Vent_airflow", 1, 9.5, { rise: 0.001, fall: 0.001 })], {}, 0.8],
  drone: [[cut("Drone_doom", 0.2, 4.6, { rise: 0.001, fall: 0.001 })], {}, 1],
  house: [[cut("Old House_creeky metal and wood_ambiance_7", 0.12, 7.4, { fall: 1.5 })], { drive: 1.6 }],
  works: [[cut("Mechanical Randomness_Spooky_4", 0, 8, { rise: 0.5, fall: 1.6 })]],
  moan: [[cut("Mechanical Moan and Creaking", 0, 7.6, { rise: 0.4, fall: 1.4 })]],
  under: [[cut("Creepy_ambience_5", 0, 9.6, { rise: 0.6, fall: 1.8 })]],
  farYell: [[cut("Distant Yell_Echo and Reverb_2", 0, 6.5, { rise: 0.05, fall: 2.5 })]],
  farScreech: [[cut("Screech_metalic_dragging_3", 0, 1.36, { fall: 0.4 })]],
  farTaps: [[cut("Metal_random tapping", 0.4, 4.7, { fall: 0.4 })], { drive: 1.4 }],
  farTone: [[cut("Tone_Moaning", 0, 2.45, { rise: 0.1, fall: 0.5 })]],
});
