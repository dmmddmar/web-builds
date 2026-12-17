function makeCrops({at,wrap,line,path,dot,oval,box,star,use,svg}) {
  const bark = "#52271f"
  const cocoa = "#461e1a"
  const paints = {
    skin:["#ff7970","#ff495b","#ec314c"],
    root:["#fffceb","#fff2d6","#f8b989"],
    pear:["#ffe64c","#ffca0b","#ffac05"],
    berry:["#df8aff","#ba56ed","#9337c6"],
    husk:["#caeb41","#89c514","#59a10a"],
    pumpkin:["#ffc537","#ff9213","#ff7410"],
    lobe:["#ffad17","#ff7b08","#e45207"],
    star:["#ff97ac","#ff5985","#ff4168"],
    cap:["#c6a9ff","#9183fd","#6655de"],
    melon:["#8bf4bd","#43dbab","#21bd96"],
    petal:["#ff7bbf","#fa3e95","#df2275"],
    gilt:["#fffde0","#ffe92a","#ff9f00"],
    cloud:["#ffffff","#fffdf7","#cfe9ff"],
    gold:["#fff780","#ffda11","#ffae00"],
    amber:["#ffe240","#ffb212","#e77700"],
    brass:["#ffb30c","#ff8c03","#cf5600"],
    leaf:["#bce738","#88c922","#56a50f"],
    lime:["#def650","#a9db23","#72be11"],
    stem:["#bfe033","#75b417","#548d0e"],
    nut:["#f5a244","#ca6934","#9d4426"],
    seed:["#fff5b0","#ffd060","#e99333"]
  }
  const tone = key => 'url(#puff-'+key+') '+paints[key][1]
  function gradients(only) {
    return Object.entries(paints).filter(([id])=>!only || only.includes("#puff-"+id+")")).map(([id,[a,b,c]])=>{
      const band=id==="gilt"?'<stop offset=".16" stop-color="#ffe625"/><stop offset=".19" stop-color="#ffffdb"/><stop offset=".32" stop-color="#fffaab"/><stop offset=".35" stop-color="#ffef3e"/>':""
      return `<linearGradient id="puff-${id}" x1="20%" y1="0%" x2="65%" y2="100%"><stop stop-color="${a}"/>${band}<stop offset=".48" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`
    }).join("")
  }
  const groundFade = '<radialGradient id="puff-cast"><stop stop-color="#672906" stop-opacity=".64"/><stop offset=".76" stop-color="#702a09" stop-opacity=".37"/><stop offset="1" stop-color="#742708" stop-opacity="0"/></radialGradient>'
  const shell = (d,paint,skin="",w=3.9,rim=bark)=>path(d,paint)+skin+line(d,rim,w)
  const shine = (x,y,w,h,angle=-38,tint="#fff8d9")=>oval(x,y,w,h,tint,"none",0,angle)
  const smile = (x,y,k=1,angle=11)=>at(x,y,k,
    oval(-9.2,-.3,2.7,3.8,cocoa)+oval(9.2,0,3.15,4.1,cocoa)
    +line("M-3.1 2.2Q.2 6.3 3.5 2",cocoa,2.65),angle)
  function leaf(x,y,scale,angle,gold=false,light=false) {
    const color=tone(gold?light?"gold":"amber":light?"lime":"leaf")
    const shade=gold?"#e78803":"#599b0c"
    const blade=shell("M0 0C-14-1-24-16-18-31C-15-41-8-45-1-44C14-42 23-26 16-13Q11-2 0 0Z",color,
      path("M0 0Q-10-8-10-23Q-5-13 3-11Q13-13 17-26Q20-7 0 0",shade)
      +path("M-15-29Q-10-46 6-37Q-8-39-15-29",gold?"#fff896":"#def966"),3.9/scale)
    return at(x,y,scale,wrap(blade,'transform="scale(.76 1)"'),angle)
  }
  function greens(x,y,k,gold) {
    return at(x,y,k,leaf(-1,0,.68,-54,gold)+leaf(1,1,.77,56,gold,true))
  }
  function stalk(d,lit,gold) {
    return line(d,bark,10.6)+line(d,gold?"#e8920a":"#975033",4.4)+line(lit,gold?"#fff18b":"#c07140",1.9)
  }
  function ruby(gold) {
    const tip="M37 94C35 89 29 89 22 84C5 73 10 46 30 39C45 33 67 34 78 47C92 65 79 82 62 87Q49 90 43 94Z"
    const crown="M50 46Q39 38 29 41C17 43 10 37 10 29Q10 19 25 22C20 11 27 3 35 4Q46 4 52 16C59 5 70 3 76 9Q83 14 78 26C92 21 94 36 83 42Q75 48 65 45Q58 43 50 46Z"
    return shell(tip,tone(gold?"gold":"skin"),
      path("M14 71C30 87 69 83 76 63Q66 69 52 68C70 66 78 56 74 44C94 61 80 82 62 87Q49 90 43 94L37 94Q35 89 22 84Q15 79 14 71",gold?"#ef9501":"#ce2746")
      +path("M17 79Q27 81 53 89L43 94H37Q36 90 22 84Z",tone("root"))
      +path("M39 93L46 87L53 89L43 94Z","#ecaf7b")
      +shine(28,51,7.5,4.35,-39,gold?"#ffffdc":"#ffd8cc")
      +dot(21,59,1.3,gold?"#ffffce":"#ffaca3"))
      +oval(51,46,8.5,3.5,gold?"#c26d00":"#b8233c")
      +shell(crown,tone(gold?"lime":"leaf"),
        path("M11 30Q16 36 25 33Q31 31 39 36Q30 29 30 15Q37 21 43 34Q47 27 52 24L52 17Q58 11 66 10Q54 24 53 36Q62 32 72 17Q73 25 69 30Q79 25 88 30Q75 30 63 38Q75 43 86 37Q83 45 70 46Q60 42 50 46Q38 38 29 41Q14 44 11 30",gold?"#8baf0d":"#59970b")
        +path("M28 17Q33 0 47 16Q35 8 28 17M55 22Q65 5 75 13Q66 10 55 22","#e0f354")
        +line("M25 22Q30 34 42 39M52 16Q56 28 50 45M78 26Q71 27 60 39",gold?"#839311":"#487d0a",2.4))
      +smile(32.7,71.5,1.03,14)
  }
  function sunpear(gold) {
    return stalk("M49 32Q49 12 35 10","M35 9L40 11",gold)
      +leaf(49,27,.9,69,gold,true)
      +shell("M46 23C30 23 30 42 21 51C3 68 11 88 35 93C60 99 90 85 85 62C83 54 74 50 69 39Q61 20 46 23Z",tone(gold?"gilt":"pear"),
        path("M13 68C21 88 69 84 72 64Q74 53 66 34L75 47Q99 70 72 87C51 101 14 94 13 68",gold?"#c55d04":"#f59305")
        +path("M39 24Q47 22 55 24Q48 29 39 24",gold?"#e98400":"#e48b06")
        +shine(33,50,7,3.2,-61)+shine(25,58,4.4,2.35))
      +smile(37,71,.99,12)
  }
  function twinberry(gold) {
    function ball(x,y,k,turn,back) {
      return at(x,y,k,shell("M-25 0C-25-16-13-26 1-26C15-27 27-16 27-1C27 14 15 26-1 26C-16 26-26 16-25 0Z",tone(gold?"gold":"berry"),
        path("M-23 8C-13 22 19 15 19-9Q19-17 13-23C35-14 32 17 10 24Q-16 30-23 8",gold?"#f19804":back?"#75299e":"#852bb8")
        +at(-1,-16,.98,star(0,0,7.4,gold?"#db7506":"#702695",gold?"#e68c09":"#923aba",1.7,5,.65),-7)
        +shine(-15,-12,5.3,2.7,-47,gold?"#fffbc8":"#ffe3ff")
        +smile(back?2:-3.3,6.6,.82,4),3.7/k),turn)
    }
    return line("M34 59Q39 32 56 20Q69 23 74 43",bark,5.3)
      +ball(71,55,.91,-17,true)
      +ball(31.5,65,1.06,13,false)
      +stalk("M49 38Q50 22 66 18","M61 18L65 17",gold)
      +leaf(50,27,.86,-69,gold)
  }
  function honeyhorn(gold) {
    const cob="M24 64C25 39 47 3 65 4Q84 7 76 43L63 77Z"
    const rows="M44 21Q59 21 77 30M34 35Q52 36 75 47M28 50Q47 50 68 61M64 5Q47 30 42 58M73 11Q70 31 59 56"
    return shell(cob,tone(gold?"gold":"pear"),
      path("M74 10Q80 49 36 54L56 74L72 58Q83 22 74 10",gold?"#f39b00":"#ff9b06")
      +line(rows,gold?"#e48908":"#dc7416",3.1)
      +shine(56,15,6,2.5,-47)+shine(42,30,4.4,1.9,-51))
      +shell("M42 92C56 50 72 51 84 40C91 37 92 44 90 55Q86 92 42 92Z",tone(gold?"amber":"leaf"),
        path("M49 91Q78 80 90 47Q91 86 49 91",gold?"#d87000":"#4d9208"))
      +shell("M48 94C22 94 5 78 14 44Q15 32 22 36C33 51 54 54 59 79Q60 92 48 94Z",tone(gold?"gold":"husk"),
        path("M58 72Q56 90 43 89Q18 89 13 62C12 86 32 96 48 94Q62 91 58 72",gold?"#f69600":"#538e0a")
        +path("M19 41Q16 58 23 67Q18 64 17 55Q16 47 19 41",gold?"#fff29a":"#ddf760"))
      +smile(34,75,1,16)
  }
  function puffkin(gold) {
    const body="M42 20Q58 8 72 22C92 22 107 65 88 78Q82 85 72 85Q64 94 52 92Q40 99 24 88C-8 88 1 31 30 24Q35 20 42 20Z"
    return leaf(47,26,.88,-69,gold)
      +shell(body,tone(gold?"amber":"lobe"),
        path("M13 68Q22 73 32 67L58 65Q83 68 87 49Q88 41 83 28C103 48 98 82 72 85Q57 102 24 88Q9 88 6 69Z",gold?"#e77b00":"#d64608")
        +path("M46 27C63 12 86 41 78 71Q75 86 62 91L49 91C65 66 64 42 46 27Z",tone(gold?"gilt":"pumpkin"))
        +path("M56 77Q75 73 79 56Q81 78 65 89L52 92Z",gold?"#efa000":"#f56305")
        +line("M52 27C64 16 84 39 79 68Q78 78 72 85M19 85C0 63 23 21 44 26M44 24Q59 7 72 22",gold?"#c96b00":"#ba3f08",3.1)
        +shine(24,36,6.6,3,-42,"#ffe885"))
      +shell("M46 27C23 26 9 70 25 88Q39 99 53 92C73 80 66 32 46 27Z",tone(gold?"gilt":"pumpkin"),
        path("M19 71C23 85 55 89 62 58Q67 86 52 93Q39 99 25 88Z",gold?"#eda008":"#f66b09")
        +shine(36,41,7.3,3.8,-52)+dot(29,49,1.3,"#ffe877"),2.9,gold?"#c46602":"#bd4208")
      +oval(47,27,9,3,gold?"#b55d07":"#ab3406")
      +stalk("M47 26Q47 11 57 8","M52 11L56 8",gold)
      +smile(36,71,1.06,9)
  }
  function starberry(gold) {
    const body="M44 22Q51 11 58 22L67 37L87 41Q100 44 90 55L75 68L76 85Q77 97 64 92L46 82L29 90C18 94 13 87 17 75L21 62L8 48Q0 37 15 35L33 34Z"
    return greens(54,28,.97,gold)
      +shell(body,tone(gold?"gold":"star"),
        path("M57 24L67 37L83 40Q73 39 63 42ZM7 42Q21 55 25 59L20 81Q20 86 26 83L47 73L67 84L66 62L92 45Q96 51 84 60L75 68L76 86Q76 97 63 91L46 82L27 91Q9 97 21 62Q6 48 7 42",gold?"#f19804":"#db2858")
        +path("M66 62L75 68L76 85Q77 95 65 92Q73 90 68 83Z",gold?"#e67c04":"#bc2549")
        +shine(48,31,3,5,21)+shine(20,41,4.6,2.4,-12)+shine(78,48,3.6,2.1,-21,"#fff4aa")
        +shine(26,75,3.4,2,-42,"#fff2a9")+shine(60,77,2.2,3.5,-21,"#fff2a9"))
      +smile(39,59,.99,12)
  }
  function mallowcap(gold) {
    const hat="M6 48C12 18 31 4 53 5C77 5 93 29 94 52Q96 67 83 67C58 69 22 61 12 56Q6 54 6 48Z"
    return shell("M28 42C31 64 15 73 22 85C30 99 72 98 71 80L69 48Z",tone(gold?"gold":"root"),
      path("M25 67L28 50L68 51L71 80Q72 93 47 94Q59 91 56 70Q42 70 25 67",gold?"#ed9108":"#eeb278")
      +smile(38,77,.93,10))
      +shell(hat,tone(gold?"gold":"cap"),
        path("M7 43C15 61 76 57 78 31Q77 23 72 14C84 20 93 39 94 53Q96 67 83 67C58 69 22 61 12 56Q5 53 7 43Z",gold?"#f69904":"#6c4ac9")
        +shine(51,21,14.3,10.6,12,"#fff9e3")
        +shine(20,32,5.1,8.2,28,"#fff9df")
        +shine(42,53,5.6,4.5,9,"#fffbe5")
        +shine(81,43,6.2,9.3,-24,gold?"#fff0b0":"#ffe3da")
        +shine(30,18,6.2,2.3,-31))
  }
  function moonmelon(gold) {
    const body="M48 22C3 23-10 79 37 92C65 100 94 87 93 58C93 34 71 19 48 22Z"
    return leaf(46,27,.88,-67,gold)
      +line("M51 25C65 3 98 7 86 23Q82 29 77 23",bark,9.3)
      +line("M51 25C65 3 98 7 86 23Q82 29 77 23",gold?"#ffeb53":"#d18a1c",3.4)
      +shell(body,tone(gold?"gold":"melon"),
        path("M10 60C26 96 87 76 78 34Q94 45 93 61Q91 95 53 95C33 93 13 86 10 60",gold?"#ed9200":"#20b185")
        +path("M14 75C6 52 21 29 47 23Q35 24 28 27C12 37 4 57 14 75M59 23C86 35 89 75 62 92Q72 89 78 83C95 61 85 31 66 25Z",gold?"#d77b04":"#11816b")
        +path("M46 23C15 35 8 74 40 92L29 90C0 72 13 34 35 25Z",gold?"#ec8a03":"#108969")
        +path("M52 22Q58 22 63 24C81 36 85 79 61 94L49 94C77 77 74 34 52 22Z",gold?"#ce6605":"#126858")
        +path("M51 34C39 39 47 51 57 47C54 55 36 54 36 43Q38 32 51 34",gold?"#fffde8":"#fff7ab")
        +shine(29,34,6.6,2.9,-41,gold?"#fffad5":"#d7ffe6"))
      +smile(35,70,1.02,13)
  }
  function dragonbud(gold) {
    const body="M33 35L47 20L57 34Q68 33 76 24Q82 33 79 48L90 41C98 68 78 96 48 94C18 92 5 66 8 38L20 46Q18 32 25 22Z"
    const edge=gold?"#e08109":"#c3256e"
    return leaf(47,30,.63,-32,gold)+leaf(44,37,.82,35,gold,true)+leaf(62,40,.71,63,gold)
      +shell(body,tone(gold?"gold":"petal"),
        path("M28 37Q37 44 47 20L57 34Q69 33 76 24Q69 46 55 42L47 34Q42 47 28 37M9 49Q17 62 26 61L18 48Q24 53 35 55Q26 51 24 33L15 40Z",edge)
        +path("M12 63Q45 101 68 65L56 66Q85 57 90 41C97 74 75 96 46 94Q20 91 12 63",edge)
        +path("M45 87Q60 89 74 74Q71 91 45 93",gold?"#c76d06":"#962659")
        +path("M8 38L21 48L12 47ZM72 54L90 41Q87 50 84 54Z",tone(gold?"amber":"lime"))
        +shine(31,46,5.1,2.7,-44)+shine(58,50,5.4,2.8,-42))
      +smile(38,68,1.08,13)
  }
  function cloudcrown(gold) {
    const cloud="M24 39C26 30 39 26 51 32Q71 23 79 44C96 45 102 69 84 76Q81 92 62 89Q50 102 31 88C12 90 9 77 13 70C0 60 8 40 24 39Z"
    const hat="M30 43L22 12L37 21L52 7L64 22L83 15L73 46Q53 55 30 43Z"
    return shell(cloud,tone(gold?"gold":"cloud"),
      path("M9 54Q8 71 26 64Q14 79 32 81Q49 93 58 79Q78 83 77 68Q93 65 88 49C100 60 94 73 84 76Q81 92 62 89Q50 102 31 88C12 90 9 77 13 70Q5 64 9 54",gold?"#ed9302":"#a8c9f3")
      +path("M24 39Q44 35 68 47Q55 60 22 47",gold?"#f2a90b":"#c9ddf6")
      +smile(39,66,1.15,10)+shine(18,49,5,2.4,-45))
      +shell(hat,tone(gold?"amber":"gold"),
        path("M25 21L37 21L52 7L64 22L83 15L73 37Q58 21 29 30Z",gold?"#d9740a":"#dc730d")
        +path("M37 21L52 7L64 22Q51 19 37 21",tone("gold"))
        +path("M22 12L43 29L49 16L64 33L83 15L73 46Q53 55 30 43Z",tone("gold"))
        +line("M33 40Q54 49 71 42","#ed8c07",3.1)
        +path("M48 27L55 35L47 42L41 34Z",gold?"#fffed5":"#ff4c71",gold?"#c66b00":"#b65525",2.4)
        +shine(32,33,1.9,5,-12))
      +dot(22,12,4,"#ffe773",bark,3.2)+dot(52,7,4,"#ffe773",bark,3.2)+dot(83,15,4,"#ffe773",bark,3.2)
  }
  function seed(gold=false) {
    return shell("M70 18C83 32 78 62 57 77C36 93 14 82 19 59C22 37 56 6 70 18Z",tone(gold?"gold":"seed"),
      path("M19 61Q33 78 58 54Q76 36 70 18C85 39 74 75 44 82Q17 87 19 61",gold?"#e77d05":"#de8737")
      +shine(40,40,9,4,-47,"#fff9d8"),5.8)
  }
  function seedling(stage,gold) {
    const stem=gold?"#ffc420":"#80b719"
    if (stage===0) {
      return line("M52 68Q51 56 46 49",bark,7)
        +at(20,35,.6,seed(gold),-2)
        +leaf(49,56,.56,-51,gold)
        +leaf(50,56,.61,52,gold,true)
    }
    const stalk=stage===1?"M50 83Q42 63 48 52":"M50 83Q54 62 46 37"
    return line(stalk,bark,9.3)+line(stalk,stem,2.4)
      +(stage===1
        ? leaf(47,56,.85,-59,gold)+leaf(47,56,.86,44,gold,true)
        : leaf(47,42,.92,-57,gold)+leaf(47,43,.83,19,gold,true)
          +leaf(50,70,.66,-66,gold,true)+leaf(51,66,.85,58,gold))
  }
  const plants=[ruby,sunpear,twinberry,honeyhorn,puffkin,starberry,mallowcap,moonmelon,dragonbud,cloudcrown]
  function fruit(id,gold=false) {
    return plants[id](gold)
  }
  function ground(gold) {
    return wrap(oval(58,77,43,16,"url(#puff-cast)", "none",0,-9)
        +oval(47,87,36,8.5,gold?"#c87613":"#8d4829")
        +oval(47,85,32,8,gold?"#ae5516":"#693527"),gold?'opacity=".76"':"")
  }
  function dirt(gold) {
    const dark=gold?"#d67c15":"#934523"
    const mid=gold?"#faaa29":"#b76534"
    const bright=gold?"#ffdb68":"#df8950"
    const clod=(x,y,k)=>at(x,y,k,
      path("M-9 3Q-7-7 0-7Q7-6 9 3Q4 7-9 3Z",dark)
      +path("M-8 3Q-8-5 0-6Q5-5 6 0Q5 6-8 3Z",mid)
      +path("M-7 0Q-5-7 3-5Q-2-5-7 0Z",bright))
    return clod(13,86,.49)+clod(23,89,.98)+clod(79,87,.66)+clod(69,91,1.08)
  }
  function rooted(id,gold,stage) {
    const ready=stage===3
    const name=ready?(gold?"gold":"crop")+id:(gold?"budG":"bud")+stage
    const soil=gold?"sun":"clay"
    const layer=content=>ready?content:at(7,9,.84,content)
    return svg(layer(use(soil+"Base"))+wrap(use(name),'class="shoot"')+layer(use(soil+"Edge")),
      "0 0 100 100",ready?"icon planted":"icon seedling")
  }
  function symbols() {
    const all={seed:seed()}
    for (const gold of [false,true]) {
      const soil=gold?"sun":"clay"
      all[soil+"Base"]=ground(gold)
      all[soil+"Edge"]=dirt(gold)
      plants.forEach((render,i)=>all[(gold?"gold":"crop")+i]=render(gold))
      for(let i=0;i<3;i++) all[(gold?"budG":"bud")+i]=seedling(i,gold)
    }
    return all
  }
  function appIcon() {
    const image=box(0,0,100,100,22,"#ace486")+oval(54,85,38,10,"#87bd50")+at(2,0,.96,ruby(false))
    return svg("<defs>"+gradients(image)+"</defs>"+image)
  }
  return {symbols,fruit,rooted,greens,appIcon,definitions:gradients()+groundFade}
}
