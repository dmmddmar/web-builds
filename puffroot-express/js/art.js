const Art = (() => {
  const ink = "#4b3034"
  const oak = "#76432b"
  const pine = "#304735"
  const navy = "#41313a"
  const plum = "#513752"
  const wrap = (content, attrs = "") => `<g ${attrs}>${content}</g>`
  const at = (x, y, scale, content, angle = 0) => wrap(content, `transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})"`)
  const rep = (n, fn) => Array.from({length: n}, (_, i) => fn(i)).join("")
  const line = (d, stroke = ink, w = 3) => `<path d="${d}" stroke="${stroke}" stroke-width="${w}" fill="none"/>`
  const path = (d, fill, stroke = "none", w = 3) => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`
  const dot = (x, y, r, color, stroke = "none", w = 3) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="${stroke}" stroke-width="${w}"/>`
  const oval = (x, y, rx, ry, fill, stroke = "none", w = 3, angle = 0) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" transform="rotate(${angle} ${x} ${y})"/>`
  const box = (x, y, w, h, r, fill, stroke = "none", sw = 3) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`
  const points = (x, y, r, count, twist = 0) => Array.from({length:count}, (_, i) => {
    const t = twist + i * Math.PI * 2 / count
    return [x + Math.sin(t) * r, y - Math.cos(t) * r]
  })
  const star = (x,y,r,fill,stroke="none",w=2,n=5,k=.56) => {
    const list = points(x,y,r,n).flatMap((p,i) => [p,points(x,y,r*k,n,Math.PI/n)[i]])
    return path("M" + list.map(pt => pt.map(t => t.toFixed(2)).join(" ")).join("L") + "Z",fill,stroke,w)
  }
  const gleam = (x, y, scale = 1, fill = "#fffce4") => at(x,y,scale,path("M0-12Q2-2 10 0Q2 1 0 12Q-2 2-10 0Q-2-2 0-12",fill))
  const svg = (content, view = "0 0 100 100", cls = "", preserve = "xMidYMid meet") => `<svg class="${cls}" viewBox="${view}" preserveAspectRatio="${preserve}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" stroke-linecap="round" stroke-linejoin="round">${content}</svg>`
  const use = (id,x = 0,y = 0,w = 100,h = w) => `<use href="#art-${id}" x="${x}" y="${y}" width="${w}" height="${h}"/>`
  const icon = (id, cls = "") => svg(use(id), "0 0 100 100", "icon " + cls)
  const crop = (id, gold = false, cls = "") => icon((gold ? "gold" : "crop") + id, cls)
  const bot = (key, level = 1, gold = false, cls = "") => icon(key + Math.max(1,level) + (gold ? "G" : ""), cls)
  const plants = makeCrops({at,wrap,line,path,dot,oval,box,star,use,svg})
  const {fruit,rooted,appIcon} = plants
  const coin = dot(50,50,43,"#ffca37",ink,6)+star(50,50,27,"#fff39b","#cd7418",4)
  const flower = path("M32 27C32-1 67-1 68 27C95 18 106 54 79 61C98 84 67 104 50 78C33 104 2 84 21 61C-6 54 5 18 32 27Z","#ff82a4",ink,6)+dot(50,49,15,"#ffdc68",ink,5)
  const drop = path("M50 7Q18 43 18 61A32 32 0 0 0 82 61Q82 43 50 7Z","#61d8ff","#34405c",7)+line("M34 61Q33 69 41 74","#edfeff",7)
  const cog = path("M41 8H59L63 19L72 23L83 20L91 34L83 44V56L91 65L83 80L72 77L62 82L58 93H42L38 82L28 77L17 80L9 65L17 56V44L9 34L17 20L28 23L37 19Z","#fffaf0",ink,6)+dot(50,50,13,"#8ac462",ink,6)
  const wheel = (x,y,r=12) => dot(x,y,r,"#5b5153",ink,5)+dot(x,y,r*.44,"#fff4d6")
  const crown = path("M31 30L26 10L41 17L50 5L59 17L74 10L69 30Z","#ffd447",ink,4.7)
  function robot(job,level,gold) {
    const seed = job==="drill"
    const pump = job==="rain"
    const drone = job==="bee"
    const color = gold?"#ffd044":seed?"#ff9b52":pump?"#61c8ef":"#b997f4"
    const pane = gold?"#fff5a5":"#e7fcff"
    const steel = gold?"#ffb934":"#acbbc9"
    const mirror = content=>content+wrap(content,'transform="translate(100 0) scale(-1 1)"')
    let detail = ""
    if (level>1) detail+=mirror(box(8,50,14,19,5,steel,ink,4.8))
    const antenna = seed?70:pump?18:50
    if (level>2) detail+=at(antenna,13,1,line("M0 22V2",ink,5)+dot(0,0,6,"#ff606b",ink,4))
    if (level>3) detail+=mirror(path("M10 60L4 45L20 50V69Z",color,ink,4.2))
    if (seed) detail+=box(28,66,44,12,4,steel,ink,5)+wheel(30,78,13)+wheel(70,78,13)
      +path("M20 12H54L47 36H28Z",color,ink,5)+line("M15 12H59",ink,6)
      +path("M44 76H56L50 91Z",pane,ink,4)
    if (pump) detail+=box(27,60,46,26,6,steel,ink,5)+box(15,77,70,13,6,color,ink,5)
      +path("M32 34V22Q32 13 45 13H64L75 24H46V34Z",steel,ink,5)+box(61,7,15,23,5,color,ink,5)
      +at(77,15,.22,drop)
    if (drone) detail+=mirror(line("M25 40L17 19",ink,6)+box(4,15,30,10,5,pane,ink,4.7)
      +path("M27 60L19 77L33 89L40 82L33 75L41 64Z",color,ink,4.8))
    const y = drone?29:32
    return detail+box(15,y,70,40,16,color,ink,5.4)
      +box(27,y+9,46,22,10,ink)+oval(40,y+20,3.7,6,pane)+oval(60,y+20,3.7,6,pane)
      +(level>=5||gold?crown:"")
  }
  const packet = at(50,50,1,box(-33,-39,66,78,7,"#fffbdd",ink,5.5)+line("M-30-25H30",ink,5)
    +line("M0 23V7",ink,6)+plants.greens(0,10,.7,false),-12)
  const mergeIcon = line("M19 80V70Q19 61 29 56L50 44L71 56Q81 61 81 70V80M50 45V15M29 34L50 13L71 34",ink,11)
  const hand = path("M30 80Q6 61 9 46Q13 37 29 53L27 23Q28 10 41 17L44 36V12Q51 2 59 12V35L63 18Q71 10 78 21L76 40Q85 24 91 40Q92 61 74 80Z","#ffcc57",ink,5.5)
    +box(28,74,50,17,5,"#5dc5a6",ink,5)
  const can = line("M71 38Q96 29 93 51Q92 63 76 63M35 35Q35 11 51 11Q69 11 69 35",ink,6)
    +path("M32 52L11 31L5 39L32 80Z","#50bfec",ink,5.5)+line("M5 38L17 23",ink,8)
    +box(29,31,51,55,9,"#71d4ef",ink,5.5)+at(38,41,.34,drop)
  const plot = box(7,8,86,84,11,"#ffcd90",ink,5)
    +rep(4,i=>box(15+i%2*37,16+Math.floor(i/2)*36,33,32,6,"#c18658"))
    +path("M48 9H91V53H78V34L46 66L34 54L66 22H48Z","#fffcf4",ink,5)
  const wagon = wheel(25,77)+wheel(69,77)+dot(25,77,5,"#ffc043")+dot(69,77,5,"#ffc043")
    +path("M10 28L91 21V59L81 69H10Z","#ad552e",ink,5)
    +box(10,29,71,40,4,"#f3954c",ink,5)
    +line("M14 51H78","#be5d2f",3.7)+line("M23 35V63M68 35V63",ink,4.6)
    +path("M6 24L16 13H93V26L84 36H6Z","#ffcb70",ink,5)
    +path("M17 23L22 18H83L78 23Z","#8b4937")
    +box(6,23,78,13,4,"#ffac4e",ink,4.6)+line("M12 28H63","#ffe694",3.2)
  const tag = path("M30 24L81 11L90 46L45 90L8 54Z","#ff847e",ink,5.5)+dot(71,29,6,"#fff4db",ink,4)+at(18,28,.54,coin)
  const clipboard = at(50,50,1,box(-33,-35,66,79,8,"#ffa959",ink,5.5)+box(-24,-24,48,58,4,"#fffdf3")
    +box(-15,-42,30,19,6,"#ffdd61",ink,5.5)+line("M-13 6L-4 16L15-6","#3ba463",8),-5)
  const arrow = path("M7 48L50 7L93 48H71V88H29V48Z","#72d067",ink,6)
  const book = at(50,49,1,box(-33,-37,67,80,8,"#fff7dd",ink,5.5)
    +box(-33,-42,67,71,7,"#83c8ad",ink,5.5)+line("M-20-39V26",ink,5)
    +at(-14,-29,.44,fruit(0))+path("M5 33V50L14 44L23 50V33","#fa6961",ink,4),8)
  const pointer = path("M36 58L36 14C36 2 52 2 52 14V37Q63 30 69 40Q78 35 84 45Q95 43 94 55L88 78L79 88H48L17 61C6 50 18 40 28 48Z","#fffdf7",ink,5)
    +line("M52 37V46M69 40V48M84 45V52",ink,4)
  const check = line("M13 53L40 79L86 23","#398152",15)
  const speaker = path("M9 35H25L53 11V89L25 65H9Z","#ffdc68",ink,6)+line("M69 34Q82 50 69 66M82 21Q105 50 82 79",ink,7)
  const film = box(7,19,86,62,12,ink)+path("M41 33V67L68 50Z","#fffaf0")
  const lock = line("M26 44V32C26 0 74 0 74 32V44",ink,10)+box(14,39,72,52,10,"#ffc552",ink,5)
    +dot(50,59,8,ink)+line("M50 62L50 74",ink,8)
  const flame = path("M33 8Q62 20 61 43Q71 39 71 27C103 53 86 94 52 94C17 94 3 63 20 37L26 49Q41 31 33 8","#ff7638",ink,5)+path("M44 41Q25 66 34 79C49 98 81 80 66 55L59 65Z","#ffe265")
  const gem = star(50,51,45,"#ffd447",ink,6)
  const misc = {coin,flower,cog,drop,packet,hand,can,plot,wagon,tag,clipboard,arrow,book,check,speaker,film,lock,flame,gem,pointer,
    merge:mergeIcon,upgrade:arrow,
    plus:line("M50 22V78M22 50H78",ink,13),
    close:line("M24 24L76 76M24 76L76 24",ink,12),
    spark:gleam(50,50,4,"#ffffd3"),
    petal:oval(50,50,21,40,"#ff9cb2","none",0,37)
  }
  function sprites() {
    const symbols = { ...misc, ...plants.symbols() }
    for (const g of [false,true]) {
      for (let i=1;i<=5;i++) for (const k of ["drill","rain","bee"]) symbols[k+i+(g?"G":"")] = robot(k,i,g)
    }
    const defs = Object.entries(symbols).map(([id,content])=>`<symbol id="art-${id}" viewBox="0 0 100 100">${content}</symbol>`).join("")
    return svg("<defs>"+plants.definitions+defs+"</defs>", "0 0 1 1","library")
  }
  return { ink, oak, pine, navy, plum, wrap, at, rep, line, path, dot, oval, box, points, star, gleam,
    svg, use, icon, crop, bot, rooted, appIcon, sprites, fruit, robot }
})()
