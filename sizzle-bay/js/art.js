const Art = (() => {
  const ink = '#253250'
  const cocoa = '#652d34'
  const path = (d, fill, stroke = 'none', width = 3) => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`
  const line = (d, stroke, width = 3) => path(d, 'none', stroke, width)
  const oval = (x, y, rx, ry, fill, stroke = 'none', sw = 3) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`
  const dot = (x, y, r, color, stroke, sw) => oval(x, y, r, r, color, stroke, sw)
  const rect = (x, y, w, h, r, color, stroke = 'none', sw = 3) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${color}" stroke="${stroke}" stroke-width="${sw}"/>`
  const group = (t, content) => `<g transform="${t}">${content}</g>`
  const symbol = (name, content, view = '0 0 100 100') => `<symbol id="i-${name}" viewBox="${view}" stroke-linecap="round" stroke-linejoin="round">${content}</symbol>`
  const use = (id, x = 0, y = 0, size = 100) => `<use href="#i-${id}" x="${x}" y="${y}" width="${size}" height="${size}"/>`
  const icon = (id, cls = '') => `<svg class="icon ${cls}" aria-hidden="true" focusable="false">${use(id, 0, 0, '100%')}</svg>`
  const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
  const grad = (id, ...colors) => `<linearGradient id="${id}" x1="0" x2="0.16" y1="0" y2="1">${colors.map((c, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient>`
  const shine = (x, y, size, color = '#fff') => group(`translate(${x} ${y}) scale(${size / 20})`, path('M0-12 Q1-2 10 0 Q1 1 0 12 Q-2 1-10 0 Q-1-2 0-12', color))
  const star = 'M50 10 61 34 88 37 68 56 74 83 50 70 26 83 32 56 12 37 39 34Z'
  const fill = id => `url(#${id})`
  const defs = [
    grad('ice', '#fff', '#dcf8ff', '#90c6dd'),
    grad('mint', '#acffd0', '#39e5bc', '#04ae9a'),
    grad('red', '#ff8b67', '#fc503c', '#d12540'),
    grad('blue', '#89eeff', '#38bdff', '#2981f2'),
    grad('gold', '#fff57b', '#ffd327', '#ff990d'),
    grad('pink', '#ffb1d0', '#ff6096', '#e4306f'),
    grad('purple', '#dca6ff', '#a765ed', '#723ec0'),
    grad('sauce', '#ffc520', '#f77507', '#da3f11'),
    '<radialGradient id="porcelain" cx="45%" cy="24%" r="79%"><stop stop-color="#fffef6"/><stop offset=".46" stop-color="#f6fcff"/><stop offset=".72" stop-color="#d4f1ff"/><stop offset=".9" stop-color="#9dd8fc"/><stop offset="1" stop-color="#76aee5"/></radialGradient>',
    '<linearGradient id="pointerFinger" gradientUnits="userSpaceOnUse" x1="32" y1="57" x2="52" y2="28"><stop stop-color="#83bfea"/><stop offset=".32" stop-color="#b9e8ff"/><stop offset=".75" stop-color="#effaff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>',
    '<radialGradient id="thumbShade" cx=".62" cy=".23" r=".7"><stop stop-color="#5787c8"/><stop offset=".58" stop-color="#89c7f5"/><stop offset="1" stop-color="#b7e5ff" stop-opacity="0"/></radialGradient>',
    '<radialGradient id="softPalm"><stop stop-color="#f8fcff"/><stop offset="1" stop-color="#f6fcff" stop-opacity="0"/></radialGradient>',
    '<linearGradient id="sleeve" x1=".22" y1="0" x2=".83" y2=".87"><stop stop-color="#ffce6d"/><stop offset=".22" stop-color="#ff7c42"/><stop offset=".52" stop-color="#ff452f"/><stop offset=".83" stop-color="#e12237"/><stop offset="1" stop-color="#ae2540"/></linearGradient>'
  ].join('')

  const stages = { ready: 0, raw: 9, grilling: 18, gold: 27 }
  const foodId = (id, stage = 'ready') => 'food' + (stages[stage] + id)
  const atlas = '<image id="foodSheet" width="600" height="600" href="art/dishes-v013.webp"/>'
  const foods = atlas + repeat(36, id => {
    const x = id % 6 * 100
    const y = Math.floor(id / 6) * 100 + 6.25
    const crop = `<svg width="100" height="87.5" viewBox="${x} ${y} 100 87.5" overflow="hidden"><use href="#foodSheet"/></svg>`
    return symbol('food' + id, crop, '0 0 100 87.5')
  })

  const coin = dot(50, 52, 45, '#cd6916', '#823c21', 5)
    + dot(50, 47, 43, fill('gold'), '#a74f1b', 3.8)
    + dot(50, 47, 33, '#ffb305', '#ffec68', 4)
    + path('M17 51A32 32 0 0 1 77 30Q42 8 17 51', '#e17d00')
    + group('translate(13 11) scale(.74)', path(star, '#ffc018', '#cb6400', 5))
    + group('translate(13 8) scale(.74)', path(star, '#fff465', '#ed9005', 2))
    + line('M17 28Q24 14 42 11', '#fffee0', 6) + shine(78, 20, 23)
  const ticket = group('rotate(-20 50 50)',
    path('M12 19H88Q95 19 95 26V43Q80 49 95 57V76Q95 82 88 82H12Q5 82 5 75V57Q21 50 5 43V26Q5 19 12 19Z', fill('pink'), '#762846', 5)
    + path('M11 27H89L88 35H13Z', '#ffdeea')
    + rect(25, 30, 50, 41, 5, '#d62d74', '#ffacc3', 3)
    + group('translate(28 29) scale(.44)', path(star, '#fff4bd', '#ffecba', 4))
    + line('M18 29v5M18 67v6M82 29v5M82 67v6', '#a22a58', 3))
  const crown = path('M13 29L34 50L50 20L65 50L88 28L78 78H23Z', fill('gold'), '#994418', 5)
    + rect(21, 70, 59, 12, 4, '#ffcf15', '#994418', 3)
    + dot(12, 28, 8, '#ffe54c', '#994418', 4) + dot(50, 19, 8, '#ffe54c', '#994418', 4) + dot(87, 28, 8, '#ffe54c', '#994418', 4)
    + path('M43 57L50 46L57 57L50 66Z', '#ff3b64', '#b43332', 2)
  const check = line('M19 48L41 71L82 26', '#285837', 23) + line('M19 46L41 69L82 24', '#fff', 13.5)
  const gear = repeat(8, i => group(`rotate(${i * 45} 50 50)`, rect(40, 4, 20, 46, 5, '#fff')))
    + dot(50, 50, 36, '#fff') + dot(50, 50, 18, '#2b7fcc') + dot(50, 50, 13, '#23477a')
  const clipboard = group('rotate(-9 50 50)',
    rect(16, 13, 69, 81, 10, '#b46b3a', '#623434', 5)
    + rect(22, 18, 57, 67, 6, '#fffbe3', '#894128', 3)
    + line('M34 61H66M34 72H58', '#eaba71', 5)
    + path('M35 41L45 50L63 32', 'none', '#1ba983', 8)
    + rect(33, 9, 34, 15, 5, fill('blue'), ink, 4) + dot(50, 11, 6.5, '#cef7ff', ink, 3.5))
  const box = path('M7 31L48 12L93 30L91 70L50 91L10 73Z', '#f69432', cocoa, 4)
    + path('M10 33L49 50V87L12 70Z', '#ffc665')
    + path('M7 27L48 9L94 26L94 38L50 58L6 41Z', '#ffab3d', cocoa, 4)
    + path('M7 27L49 10L93 26L50 44Z', '#ffe4a0', cocoa, 3.5)
    + path('M24 20L67 37L67 60L77 54L77 32L35 15Z', '#ee593d', '#a43727', 2.3)
    + line('M18 56L33 62M18 62L29 67', '#a84a26', 3)
    + path('M83 47L85 59L77 63L77 53Z', '#ffcc6d')

  const tapIcon = path('M35 53L34 20C34 7 50 6 51 20L52 44C56 34 66 36 68 45C72 40 81 42 81 50C89 45 95 52 93 64Q90 82 80 88H43L13 60C5 51 17 42 24 48L35 58Z', '#d2dcf1', ink, 6)
    + path('M38 61V21Q39 9 47 17L49 51Q54 40 60 41Q65 41 65 51Q71 42 77 48V57Q90 44 89 63L82 76Q68 83 46 79L17 58Q11 50 21 51L35 65Z', 'white')
    + rect(39, 82, 44, 13, 5, '#fff', ink, 4)
    + line('M15 27H6M18 15L12 9M65 15L70 9M66 27H76', '#ffce20', 5)
  const tap = group('rotate(-20 50 50)', tapIcon)

  const gloveEdge = '#304677'
  const gloveShape = 'M55 29C60 18 70 15 79 19C86 10 95 10 103 14C112 10 121 15 128 23C135 30 140 41 143 53C139 81 121 103 101 112C86 114 66 112 54 105C42 98 41 82 52 74L58 70C42 60 23 48 10 34C4 28 2 18 8 11C13 4 22 4 30 10Z'
  const hand = path(gloveShape, fill('porcelain'))
    + oval(69,83,23,20,fill('thumbShade'))
    + path('M50 95Q67 110 102 101L100 111C75 116 53 106 50 95Z', '#8cc3ed')
    + path('M56 29C62 17 70 16 79 19Q86 22 91 31C81 24 67 22 65 34L75 43Z', '#b6deff')
    + path('M79 19Q90 5 103 14Q109 16 113 24C101 17 94 18 88 25Z', '#c4e6ff')
    + path('M103 14Q117 7 128 24Q114 16 109 19Z', '#b7ddf6')
    + path('M75 41L30 10C22 4 13 4 8 11C2 18 4 28 10 34C23 48 43 61 59 71L80 79Q98 55 75 41Z', fill('pointerFinger'))
    + oval(81,58,33,26,fill('softPalm'))
    + path('M128 25C136 37 135 54 127 68C117 86 103 98 86 105C101 104 119 92 128 80L143 55Z', '#77b3e7')
    + line('M56 29Q62 14 78 21M80 19Q88 8 103 15', '#6e9bd2', 4)
    + line('M58 70Q70 75 75 81', '#6093c9', 4.5)
    + line('M12 19Q15 11 24 15L39 26', '#fff', 6)
    + line('M65 27Q71 23 78 27M89 19Q93 17 98 19M113 19Q120 21 124 27', '#fff', 4.6)
    + path('M72 82C60 71 42 89 60 99C67 102 75 101 81 96Q64 94 72 82Z', '#c4e7fc')
    + line('M56 84Q52 90 61 95', '#effdff', 5)
    + line(gloveShape, gloveEdge, 6.6)
    + path('M94 106C112 96 128 78 135 54C137 45 147 45 153 52C166 68 136 119 112 124Q98 126 92 115Q90 110 94 106Z', fill('sleeve'), gloveEdge, 6.6)
    + line('M98 111Q124 96 139 57Q141 51 146 54', '#ffbc68', 4)
    + line('M144 56Q150 54 149 64', '#fff6b8', 4.7)
    + dot(114,108,7.5,fill('gold'),'#a93228',3.3) + dot(112,105.5,2.7,'#fffce0')

  const flame = path('M17 39Q13 54 28 54Q19 27 49 5Q49 21 64 32Q71 39 69 47Q80 43 78 30Q100 58 82 81C62 107 14 96 10 66Q8 53 17 39Z', fill('red'), '#952e24', 4)
    + path('M31 66Q34 73 40 71Q33 49 54 36Q52 53 64 59Q78 69 64 84Q52 96 36 84Q29 78 31 66', fill('gold'))
    + path('M51 62Q50 72 56 74Q65 84 54 88Q37 89 44 78Z', '#fffeb6')
  const grid = rect(6, 8, 88, 85, 16, fill('red'), ink, 5) + repeat(3, r => repeat(3, c =>
    rect(16 + 24 * c, 18 + 23 * r, 19, 18, 4, '#3c4965', ink, 2.5) + line(`M${20 + 24 * c} ${24 + 23 * r}h11`, '#75869a', 2.4)))
    + path('M53 51H65V39H78V51H90V64H78V76H65V64H53Z', '#ffed68', ink, 4)
  const book = group('rotate(-10 50 50)',
    rect(15, 10, 70, 81, 8, '#ae3135', ink, 5)
    + rect(22, 47, 60, 39, 5, '#ffefbf', ink, 3)
    + line('M29 81H77', '#dfae75', 2)
    + path('M54 76V96L62 91L72 96V76Z', '#20d4bc', ink, 3.5)
    + rect(14, 7, 70, 69, 8, fill('red'), ink, 4.5)
    + line('M26 11V73', '#af2f35', 4) + line('M31 12H76', '#ffb294', 3.5)
    + path('M42 43C27 37 36 21 45 25Q54 12 64 24C80 23 82 39 67 43V56H42Z', '#fff9df', cocoa, 3.5)
    + line('M44 48H65M49 35L51 44M61 35L59 44', '#e6ac82', 2.5)
    + line('M41 65H68', '#ffcb43', 4))
  const arrow = path('M7 49L50 9L93 49H69V90H31V49Z', fill('mint'), ink, 6)
    + path('M43 49L51 41L59 49V81H43Z', '#00b98d')
    + line('M24 43L50 19L73 40', '#d2ffce', 5)
    + line('M39 66H61M39 76H61', '#f0ffeb', 4.4)
  const upgrade = group('rotate(5 50 50)', use('arrow', 19, -4, 86) + use('coin', 0, 38, 60) + shine(77, 74, 30, '#fff9ac'))
  const mergeIcon = group('translate(0 1)',
    path('M19 86V66Q19 54 31 52L46 45L33 32H68V65L56 54L38 64Q33 66 33 73V86Z', 'white')
    + path('M71 86V71L59 65L68 55Q86 61 85 72V86Z', 'white') + shine(75, 20, 30, '#fff9ad'))
  const cards = group('rotate(-16 50 50)', rect(8, 15, 59, 72, 8, '#fc875e', ink, 5))
    + group('rotate(12 56 50)', rect(26, 9, 62, 81, 9, '#f4fcff', ink, 4)
      + rect(32, 16, 50, 65, 6, fill('blue')) + group('translate(32 24) scale(.5)', path(star, '#ffee53', '#a75516', 3)))
    + shine(23, 28, 32, '#fffbb0')
  const padlock = path('M25 51V32C25 0 75 0 75 32V50H60V32C60 18 40 18 40 32V50Z', fill('ice'), ink, 5)
    + rect(13, 43, 74, 48, 9, fill('gold'), ink, 5) + dot(50, 63, 8, cocoa) + rect(46, 63, 8, 16, 2, cocoa)
  const video = rect(5, 16, 90, 68, 13, fill('ice'), ink, 5) + path('M39 30L70 50L39 70Z', '#9c55d6', ink, 4)
  const closeIcon = line('M24 24L76 76M76 24L24 76', '#9f2234', 22) + line('M24 22L76 74M76 22L24 74', 'white', 15)

  function robot(type, level = 1, gold = false) {
    const color = gold ? fill('gold') : fill(['mint', 'blue', 'red'][type])
    const trim = gold ? '#ffe674' : ['#31ffe0', '#75e7ff', '#ffbc87'][type]
    const spine = level >= 2 ? line('M50 24V10', ink, 5) + dot(50, 9, 6, level >= 3 ? '#ff6043' : '#fff672', ink, 3.5) : ''
    const pads = repeat(2, i => group(i ? 'translate(100) scale(-1 1)' : '',
      rect(5, 37, 17, 26, 7, level >= 3 ? fill('gold') : fill('ice'), ink, 4)
      + (level >= 3 ? path('M17 44L3 24Q4 14 12 20L25 32Z', trim, ink, 3.5) : '')
      + (level >= 4 ? rect(3, 54, 15, 16, 5, '#394667', ink, 3.3) + path('M4 66L10 81L16 66', '#ffd557', '#935128', 2) : '')))
    const head = rect(13, 20, 74, 51, 19, color, ink, 4.5)
      + line('M21 33Q24 25 36 25H55', '#fff', 3.7)
      + rect(22, 33, 56, 31, 12, '#192945', ink, 3.3)
      + path('M24 49Q21 35 38 35H70L64 42H32Z', '#3b5176')
      + repeat(2, i => rect(33 + 26 * i, 42, 8, 15, 4, trim))
      + (level > 1 ? line('M47 54Q50 58 54 54', '#fff', 2) : '')
    const tool = [
      path('M28 66L34 82H66L72 66Z', fill('ice'), ink, 4) + rect(30, 71, 40, 10, 4, color, ink, 3)
        + oval(50, 87, 13, 9, 'white', ink, 3.1) + dot(50, 85, 6.5, '#ffb500'),
      dot(50, 69, 25, fill('ice'), ink, 4) + dot(50, 69, 20, '#264672') + repeat(level >= 3 ? 5 : 3, i =>
        group(`rotate(${i * (level >= 3 ? 72 : 120)} 50 69)`, path('M49 70C33 50 58 46 58 57Q59 64 49 70', color)))
        + dot(50, 69, 6, '#ffdb28', ink, 2.8),
      line('M33 69L25 81L39 92M67 69L75 81L61 92', ink, 13)
        + line('M33 69L25 81L39 92M67 69L75 81L61 92', '#c4e7f2', 6)
        + rect(28, 63, 44, 13, 5, color, ink, 4) + dot(50, 69, 4, '#ffe447')
    ][type]
    return spine + pads + head + tool + (level >= 5 || gold ? use('crown', 29, -5, 42) : '') + (gold ? shine(83, 25, 30) + shine(20, 68, 23) : '')
  }

  const wheel = dot(0, 0, 16, '#243049', '#22263d', 3)
    + dot(0, 0, 10, fill('ice'), '#405477', 3) + dot(0, 0, 4, '#6d839c', ink, 2)
  const cat = path('M41 54Q46 45 63 48L80 57Q91 62 91 80L64 81L45 74Z', fill('gold'), ink, 3)
    + path('M54 55L29 46L34 54L23 56Q38 64 57 60Z', fill('red'), ink, 2.8)
    + line('M60 63L77 66L94 57', ink, 13) + line('M60 63L77 66L94 57', '#ffb930', 8)
    + dot(94, 57, 6, '#fff3d4', ink, 2.6)
    + path('M42 20Q42 2 48 5L61 14Q80 13 83 21L94 11Q101 9 97 30Q104 55 76 58Q41 60 41 36Z', '#ffa448', ink, 3.4)
    + path('M52 38Q55 34 66 40L77 35L89 38L98 34Q102 55 76 55Q53 55 52 38', '#fff2ce')
    + path('M86 24L94 16L93 28Z', '#f96c57')
    + path('M62 15L66 25L71 15M74 15L77 22L80 17', '#d85329')
    + oval(67, 34, 3.1, 4.5, '#302439') + oval(90, 33, 2.7, 4.4, '#302439')
    + dot(68, 32, 1, '#fff') + dot(90.5, 31, 0.9, '#fff')
    + path('M77 37H83L80 40Z', '#8e392f', cocoa, 1.8)
    + line('M80 40Q77 46 73 42M80 40Q83 45 86 41', '#572936', 2)
    + oval(62, 41, 5, 2.8, '#ff856e') + oval(93, 39, 3, 2.2, '#ff8b76')
    + line('M59 44L51 43M61 47L54 50', '#744531', 1.8)
    + path('M53 51C36 49 31 34 36 19C41 1 66-4 82 8Q88 12 91 20Q64 18 58 26Z', fill('red'), ink, 3.5)
    + path('M49 10Q54 6 62 6Q73 8 79 19L71 20Q62 9 49 10', '#fff3b1')
    + line('M41 21Q43 13 50 11', '#ffbe9d', 3.6)
    + path('M58 25Q75 13 99 19Q104 24 95 25Q75 21 58 29Z', '#ffcb2e', ink, 2.8)
    + dot(49, 35, 10, '#ffc542', ink, 3) + dot(49, 35, 6, '#ffe376')
    + path('M45 32h7v7h-7Z', '#fffdeb')
  const scooter = oval(71, 111, 66, 5, '#18213942')
    + group('translate(30 94)', wheel) + group('translate(112 94)', wheel)
    + line('M112 92L103 64L98 53L110 40', ink, 6)
    + oval(111, 39, 6, 8, fill('ice'), ink, 3)
    + path('M29 70H73L80 89H96L102 61L116 66L101 98H66L54 90H30Z', fill('mint'), ink, 3.2)
    + rect(22, 62, 57, 12, 6, '#633f33', ink, 3.4)
    + cat
    + path('M32 65H62Q83 67 81 72L75 79H29Z', '#834336', ink, 3)
    + path('M9 89Q10 69 44 71Q62 71 67 86Q69 96 53 96H9Z', fill('mint'), ink, 3.4)
    + line('M21 79Q27 75 39 76M53 87H27', '#befaff', 3.5)
    + dot(59, 88, 4, '#ffec9f', '#378478', 2)
    + rect(7, 40, 40, 32, 6, fill('red'), ink, 3.2)
    + rect(5, 37, 43, 10, 4, '#ff7356', ink, 3)
    + path('M18 57H29V53L37 60L29 67V63H18Z', '#fff7b2')
    + line('M93 57L104 55', ink, 4)
    + path('M95 56Q99 47 108 49Q114 51 115 69L109 81L92 87L100 69Z', fill('mint'), ink, 3.4)
    + oval(114, 59, 7, 9, '#ffe341', ink, 3)
    + oval(117, 57, 3, 5, '#fff9c9')
    + path('M94 91Q98 67 123 77Q131 81 131 88Q114 82 94 91Z', fill('mint'), ink, 3.1)
    + line('M107 80L114 79', '#d4fff8', 3)

  const lunchbox = path('M7 39L18 76L79 77L92 39Z', fill('ice'), ink, 4)
    + rect(4, 27, 92, 24, 6, fill('red'), ink, 4)
    + line('M11 33H87', '#ffab92', 4.5)
    + rect(41, 27, 19, 47, 2, '#fff0cc', '#985333', 2.5)
    + dot(51, 50, 11, '#eb5632', '#ffd674', 3) + path('M44 50L50 46L58 50L50 54Z', '#fff4bd')
  const dial = dot(50, 52, 45, '#a53831', '#8f2f28', 3) + dot(50, 45, 39, '#5e6f80', ink, 4)
    + dot(50, 41, 31, fill('ice'), ink, 3)
    + group('rotate(32 50 42)', rect(39, 9, 22, 62, 10, '#53617a', ink, 3.8) + line('M50 16V35', '#fff', 5))
  const badge = path('M50 3L60 13L75 10L78 25L93 31L89 45L98 57L86 67L87 82L71 84L62 96L49 89L34 96L26 84L12 83L13 68L2 57L11 46L7 31L22 25L25 10L39 13Z', fill('gold'), '#923e26', 4)
    + dot(50, 51, 29, '#ffae09', '#ffff9e', 4) + use('check', 18, 19, 64)
  const tools = { coin, ticket, crown, check, gear, clipboard, box, tap, fire: flame, grid, book, arrow, upgrade, merge: mergeIcon, cards, lock: padlock, video, close: closeIcon, lunchbox, dial, badge, helper: robot(0, 5, true), sparkle: shine(50, 50, 84, '#fff7a4') }

  function scenery() {
    const cloud = path('M0 25Q0 14 14 14Q20 5 31 10Q50-11 65 13Q75 8 81 18Q92 17 95 25Z', '#fffdf0')
      + path('M1 25Q7 19 18 20Q27 12 41 19Q60 10 69 21Q84 16 92 25Z', '#d2f6ff')
    const frond = path('M0 0Q20-21 52-5Q35-7 32-2L33-7L25-1L19-2Q4-1 0 0Z', '#36aa60', '#247a54', 1.6)
      + path('M1-1Q24-19 48-6Q26-11 1-1', '#93df50')
    const palm = path('M0 0Q14 39 5 74H16Q21 39 3-1Z', '#ce7950', '#954d3a', 2)
      + line('M7 18l4-1M10 31l5-1M12 47l5-1M10 62l6-1', '#91452d', 2.8)
      + [-152, -103, -61, -22, 8, 41, 79, 136].map((r, i) => group(`rotate(${r}) scale(${i % 3 === 1 ? 0.79 : 1} 1)`, frond)).join('')
      + dot(0, 3, 5, '#a15830', '#78402a', 1.5) + dot(6, 5, 4, '#af6439', '#78402a', 1.6)
    const house = (x, y, w, h, color) => rect(x, y, w, h, 2, color) + rect(x - 1, y - 2, w + 2, 4, 2, '#60bed4')
      + repeat(Math.floor(w / 6), i => rect(x + 2 + i * 6, y + 4, 3, 5, 1, '#62b5d1') + rect(x + 2 + i * 6, y + 12, 3, 5, 1, '#6bb5d4'))
    const bush = path('M0 17Q-5 5 10 8Q18-6 28 3Q36-3 40 7Q52 4 54 17Z', '#21aa6f', '#238c67', 1.5)
      + path('M0 13Q-3 4 10 8Q18-6 28 3Q36-3 40 7Q52 4 53 13Q42 5 34 14Q25 4 21 12Q11 7 0 13Z', '#87d84a')
    const island = path('M0 45Q14 35 39 35Q44 19 62 22Q76 12 99 34Q118 37 121 44Z', '#6aca93', '#45b498', 1.2)
      + path('M0 45Q37 33 41 38Q55 28 65 37Q83 24 96 37Q108 35 121 44Z', '#2eb39f')
      + path('M0 44Q37 40 112 42L125 46H0Z', '#ffe196')
    const lightHouse = path('M3 47L9 12H20L26 47Z', '#fffdd8', '#30929e', 1.8)
      + path('M6 31L8 22H22L23 31ZM4 45L5 39H24L25 45Z', '#ef6656')
      + rect(8, 2, 14, 11, 2, '#ffdc56', '#498399', 1.5)
      + path('M5 3L15-6L24 3Z', '#ee5d53', '#ac5350', 1.3)
      + rect(5, 11, 19, 4, 1.5, '#318297')
    const boat = path('M1 26L37 26L31 33L8 33Z', '#ff6548', '#1d84ac', 1.5)
      + path('M18 1L4 23H18Z', '#fff8d5', '#55b6cf', 1) + path('M21 7L33 23H21Z', 'white', '#55b6cf', 1)
      + path('M21 7V0L29 3Z', '#ef3c41') + line('M1 33H38', '#abffff', 2.3)
    const gull = line('M0 0Q5-1 9 4Q13-1 18 0', '#378dbf', 2.2)
    return `<svg viewBox="0 0 390 244" preserveAspectRatio="none" stroke-linecap="round" stroke-linejoin="round" class="view" aria-hidden="true">` +
      grad('sky', '#39b9fa', '#65daff', '#e3ffff') + grad('water', '#28c6e8', '#4ce9e9', '#91f5e6')
      + rect(0, 0, 390, 168, 0, fill('sky'))
      + group('translate(-19 33) scale(.97)', cloud) + group('translate(115 15) scale(1.3)', cloud)
      + group('translate(285 25) scale(1.45)', cloud)
      + group('translate(25 99) scale(1.5)', cloud) + group('translate(238 99)', cloud)
      + group('translate(126 122) rotate(-8) scale(.7)', gull) + group('translate(144 115) scale(.46)', gull)
      + group('translate(300 76) scale(1.3)', gull)
      + path('M0 148Q12 100 59 125Q92 131 103 144Q126 134 147 140Q177 121 205 152Q246 125 266 134Q298 118 319 132Q346 103 390 123V157H0Z', '#83d7e1')
      + house(130, 136, 16, 20, '#a5e5e9') + house(147, 129, 20, 25, '#b8ecea') + house(166, 139, 16, 15, '#abe0df')
      + rect(0, 147, 390, 43, 0, fill('water'))
      + group('translate(250 104)', island) + group('translate(262 101) scale(.89)', lightHouse)
      + group('translate(295 110) scale(.48)', palm) + group('translate(-18 110) scale(1.28 .99)', island)
      + group('translate(69 112) scale(.81)', lightHouse)
      + line('M119 150h45M180 154h23M131 164h26M235 163h26M252 151h17M210 174h29M323 156h44M36 160h65M334 174h50', '#a8fff7', 2)
      + line('M166 159h9M105 155h13M119 162h7M177 168h16M310 157h17M273 164h13M146 173h12M222 151h11', 'white', 1.7)
      + `<g class="boat">${group('translate(203 132)', boat)}</g>`
      + path('M0 167Q88 172 147 177Q242 182 390 168V204H0Z', '#ffe09c')
      + line('M93 172Q222 185 353 171', '#fffae7', 2.8)
      + group('translate(10 107) rotate(-12) scale(1.08)', palm) + group('translate(382 100) rotate(23) scale(1.16)', palm)
      + group('translate(-18 161) scale(1.5)', bush) + group('translate(337 159) scale(1.32)', bush)
      + rect(0, 182, 390, 64, 0, '#9d9caa')
      + rect(0, 182, 390, 9, 0, '#776f84')
      + repeat(14, i => rect(i * 30 + 1, 180, 29, 8, 1, i % 2 ? '#f6f3dd' : '#f57e68'))
      + repeat(7, i => rect(i * 61 - 4, 208, 38, 5, 2, '#ffe2a1'))
      + line('M0 232H390', '#d2c3bd', 2)
      + '</svg>'
  }

  function table() {
    const leaf = path('M0 0Q4-28 25-35Q35-13 0 0', '#66ba46', '#498440', 1.8) + line('M2-3L19-24', '#a3e34b', 2.2)
    const towel = rect(0, 0, 80, 102, 4, '#ffe8c8', '#c56b42', 2)
      + repeat(5, i => rect(i * 18, 0, 8, 100, 1, '#ff9781') + rect(0, i * 21, 80, 9, 1, '#ff6a6a87'))
      + line('M0 90H78', '#d66747', 1.7)
    const squeeze = path('M13 25L16 2H21L25 25Z', '#fff7dd', '#a85234', 2) + rect(0, 32, 38, 78, 13, fill('red'), '#883338', 3)
      + rect(5, 24, 28, 12, 3, '#fff3d4', '#994032', 2) + rect(2, 55, 34, 33, 2, '#fffbd7')
      + line('M8 41v9M10 95v4', '#ffbf8e', 4) + dot(19, 71, 11, '#ed5128') + path('M15 66L10 62L18 63L20 57L21 63L28 63L24 67Z', '#5ca734')
    const spatula = path('M1 1L31 1L31 39L22 49H19V108H13V49H9L1 39Z', fill('ice'), ink, 2.5)
      + line('M8 9V31M16 9V36M24 9V31', '#78909b', 3)
      + rect(9, 76, 15, 63, 6, fill('mint'), ink, 2.6) + dot(16.5, 125, 3.5, '#fff3b7', ink, 1.6)
    return `<svg viewBox="0 0 390 550" class="view" preserveAspectRatio="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">`
      + rect(0, 0, 390, 550, 0, '#e58d50')
      + repeat(9, i => rect(0, i * 62, 390, 59, 2, i % 3 === 0 ? '#ffc06f' : i % 3 === 1 ? '#ffcb82' : '#ffbd71')
        + line(`M0 ${i * 62 + 4}H390`, '#ffda93', 3)
        + line(`M${i % 2 ? 18 : -16} ${i * 62 + 29}q26 -7 55 2M${i % 2 ? 360 : 375} ${i * 62 + 44}h40`, '#f4a862', 3))
      + group('translate(-39 218) rotate(-14)', towel)
      + group('translate(367 25) rotate(15)', squeeze)
      + group('translate(371 187) rotate(8)', spatula)
      + group('translate(20 78) rotate(-67)', leaf) + group('translate(24 86) rotate(-10)', leaf)
      + group('translate(-5 128) rotate(-19)', leaf)
      + group('translate(382 372) rotate(-7)', leaf) + group('translate(386 375) rotate(-55)', leaf)
      + '</svg>'
  }

  function mount() {
    const sprite = document.createElement('div')
    sprite.className = 'sprite'
    sprite.innerHTML = `<svg aria-hidden="true" width="0" height="0"><defs>${defs}
      ${Object.keys(tools).map(id => symbol(id, tools[id])).join('')}
      ${symbol('hand', hand, '0 0 160 128')}
      ${foods}
      ${repeat(3, i => repeat(6, lv => symbol('bot' + i + '-' + lv, robot(i, lv || 5, !lv))))}
      ${symbol('scooter', scooter, '0 -2 139 121')}
    </defs></svg>`
    document.body.prepend(sprite)
  }
  return { mount, icon, foodId, scenery, table }
})()
