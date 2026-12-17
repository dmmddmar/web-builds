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
  const leaf = (x,y,k,rot,gold=false,light=false) => {
    const color = gold ? light?"#fff277":"#f5ae27" : light?"#9be153":"#4fbd69"
    return at(x,y,k,path("M0 0C-19-3-21-26-8-38Q0-45 8-38C21-26 19-3 0 0Z",color,ink,5.2/k),rot)
  }
  const sprig = (x,y,k,gold) => at(x,y,k,leaf(-1,1,.91,-57,gold)+leaf(0,0,.91,51,gold,true))
  const face = (x,y,scale=1) => at(x,y,scale,
    oval(-12,0,3.2,4.1,ink)+oval(12,0,3.2,4.1,ink)+line("M-4 3Q0 8 4 3",ink,3.2))
  function fruit(id,gold=false) {
    const color = base=>gold?"#ffca28":base
    const light = base=>gold?"#fff49a":base
    const accent = base=>gold?"#ed8721":base
    const body = (d,fill)=>path(d,color(fill),ink,5.5)
    switch (id) {
      case 0:
        return leaf(47,44,.89,-51,gold)+leaf(51,42,.9,53,gold)+leaf(50,41,.86,5,gold,true)
          +body("M49 32C9 31 6 67 34 79Q48 84 54 94Q54 85 67 79C95 65 88 30 49 32Z","#ff5367")
          +path("M32 75Q52 80 70 74Q56 80 54 88Q49 81 32 75",light("#fffce1"))
          +face(50,57)
      case 1:
        return line("M48 33Q45 13 34 10",ink,6)+leaf(49,26,.76,63,gold,true)
          +body("M50 24Q35 24 31 46C26 57 13 59 17 75C23 99 76 99 83 75C87 59 74 57 69 46Q65 24 50 24Z","#ffd431")
          +path("M20 70Q31 88 59 85Q71 84 81 73Q76 91 47 90Q22 89 20 70",accent("#f4a332"))+face(50,64)
      case 2:
        return line("M27 64Q41 55 51 24Q54 50 73 66M51 23L60 9",ink,6)
          +leaf(52,25,.82,-69,gold,true)
          +dot(30,62,23,color("#9765eb"),ink,5.5)+dot(68,69,24,color("#a879fa"),ink,5.5)
          +star(27,52,9,accent("#693c91"))+star(70,58,9,accent("#693c91"))
          +oval(22,67,2.9,3.5,ink)+oval(36,67,2.9,3.5,ink)+oval(61,74,2.9,3.5,ink)+oval(75,74,2.9,3.5,ink)
      case 3:
        return body("M27 66Q26 9 50 6Q74 9 73 66L50 90Z","#ffbd21")
          +line("M34 30H66M31 44H69M50 12V45",accent("#e68428"),4)
          +path("M50 92Q14 91 9 48Q40 52 50 77Q60 52 91 48Q86 91 50 92Z",light("#81d757"),ink,5.5)
          +line("M50 78V89",ink,4)+face(50,57,.8)
      case 4:
        return line("M51 41Q44 16 60 8",ink,10)+leaf(48,31,.84,-57,gold)
          +body("M50 30C88 14 112 74 77 86Q65 91 50 89Q35 91 23 86C-12 74 12 14 50 30Z","#ff8739")
          +oval(50,59,23,33,light("#ffa73e"),ink,4.5)+face(50,60)
      case 5:
        return sprig(51,27,.82,gold)+body("M50 16Q57 16 65 37L88 39Q100 43 90 54L74 68L78 86Q80 98 68 93L50 83L32 93Q20 98 22 86L26 68L10 54Q0 43 12 39L35 37Q43 16 50 16Z","#ff658e")
          +dot(52,39,3,light("#ffe8a6"))+dot(32,77,3,light("#ffe8a6"))+dot(69,77,3,light("#ffe8a6"))+face(50,57)
      case 6:
        return path("M32 43Q38 65 28 79C22 97 78 97 72 79Q62 65 68 43Z",light("#fff9dd"),ink,5.5)
          +body("M10 44Q21 9 50 9Q79 9 90 44Q99 59 78 59H22Q1 59 10 44Z","#8b88fc")
          +dot(49,28,10,light("#fffdf8"))+dot(24,44,5,light("#fffdf8"))+dot(76,44,5,light("#fffdf8"))+face(50,73,.8)
      case 7:
        return line("M49 23Q63 7 73 14Q80 20 71 24",ink,5)+leaf(50,26,.73,-62,gold)
          +oval(50,57,40,36,color("#53d6b3"),ink,5.5)
          +line("M37 27C18 40 18 74 37 86M63 27C82 40 82 74 63 86",accent("#228779"),7)
          +path("M51 31Q43 43 58 44C47 56 33 33 51 31",light("#fffaaf"))+face(50,62)
      case 8:
        return leaf(50,37,.9,-55,gold)+leaf(50,37,.9,55,gold)+leaf(50,35,.76,3,gold,true)
          +body("M50 93Q10 89 9 45L21 50Q16 33 26 21L39 35L50 22L61 35L74 21Q84 33 79 50L91 45Q90 89 50 93Z","#f74f96")
          +path("M21 62Q48 98 79 62Q74 85 50 90Q27 85 21 62",accent("#d03283"))+face(50,58)
      case 9:
        return path("M25 42C8 42 2 65 17 72Q15 92 42 88Q54 99 68 87Q90 88 88 70Q102 50 78 42Q75 29 60 32Q39 20 25 42Z",light("#faffff"),ink,5.5)
          +path("M29 39L22 13L39 23L50 6L61 23L78 13L71 39Z",color("#ffcf37"),ink,5)
          +dot(50,28,4,accent("#f26578"))+face(50,61,1.18)
    }
  }
  function seedling(stage,gold) {
    const h = [61,48,38][stage]
    const k = [.56,.81,1][stage]
    return oval(50,82,21,6,gold?"#ce8134":"#9d5736")
      +line("M50 82 Q47 63 51 "+(h-1),ink,6)
      +at(50,h,k,leaf(0,0,.93,-61,gold)+leaf(0,0,.93,55,gold,true))
      +(stage===2?leaf(50,68,.59,66,gold):"")
  }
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
    +line("M0 23V7",ink,6)+sprig(0,10,.64,false),-12)
  const mergeIcon = line("M19 80V70Q19 61 29 56L50 44L71 56Q81 61 81 70V80M50 45V15M29 34L50 13L71 34",ink,11)
  const hand = path("M30 80Q6 61 9 46Q13 37 29 53L27 23Q28 10 41 17L44 36V12Q51 2 59 12V35L63 18Q71 10 78 21L76 40Q85 24 91 40Q92 61 74 80Z","#ffcc57",ink,5.5)
    +box(28,74,50,17,5,"#5dc5a6",ink,5)
  const can = line("M71 38Q96 29 93 51Q92 63 76 63M35 35Q35 11 51 11Q69 11 69 35",ink,6)
    +path("M32 52L11 31L5 39L32 80Z","#50bfec",ink,5.5)+line("M5 38L17 23",ink,8)
    +box(29,31,51,55,9,"#71d4ef",ink,5.5)+at(38,41,.34,drop)
  const plot = box(7,8,86,84,11,"#ffcd90",ink,5)
    +rep(4,i=>box(15+i%2*37,16+Math.floor(i/2)*36,33,32,6,"#c18658"))
    +path("M48 9H91V53H78V34L46 66L34 54L66 22H48Z","#fffcf4",ink,5)
  const wagon = wheel(27,77)+wheel(73,77)+box(10,28,80,40,4,"#e59660",ink,5)
    +line("M18 49H82","#af673f",4)+box(6,19,88,14,4,"#ffbf81",ink,5)
    +line("M25 35V65M75 35V65",ink,4)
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
    seed:oval(50,50,26,38,"#ffdd79",ink,6,38),
    spark:gleam(50,50,4,"#ffffd3"),
    petal:oval(50,50,21,40,"#ff9cb2","none",0,37)
  }
  function sprites() {
    const symbols = { ...misc }
    for (const g of [false,true]) {
      for (let i=0;i<10;i++) symbols[(g?"gold":"crop")+i] = fruit(i,g)
      for (let i=0;i<3;i++) symbols[(g?"budG":"bud")+i] = seedling(i,g)
      for (let i=1;i<=5;i++) for (const k of ["drill","rain","bee"]) symbols[k+i+(g?"G":"")] = robot(k,i,g)
    }
    const defs = Object.entries(symbols).map(([id,content])=>`<symbol id="art-${id}" viewBox="0 0 100 100">${content}</symbol>`).join("")
    return svg("<defs>"+defs+"</defs>", "0 0 1 1","library")
  }
  return { ink, oak, pine, navy, plum, wrap, at, rep, line, path, dot, oval, box, points, star, gleam,
    svg, use, icon, crop, bot, leaf, sprites, fruit, robot }
})()
