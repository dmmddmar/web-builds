const Valley = (() => {
  const {ink,at,rep,line,path,dot,oval,box,svg,use,wrap} = Art
  function meadow() {
    const tuft = path("M-8 0L-12-9L-4-5Q-4-20 1-13L4-5Q15-14 10-5L8 0Z","#71bd62")
    const grass = line("M-5-1L-7-5M0-2V-7M5-1L7-4","#8ece70",2.4)
    const daisy = (x,y,k,color) => at(x,y,k,oval(1,5,8,3,"#87c868")+rep(5,i=>at(0,0,1,dot(0,-4,3.8,color),i*72))+dot(0,0,3.1,"#ffbf35"))
    const bits = rep(14,row=>rep(9,col=>{
      const idx = row*17+col*13
      const x = 7+col*47+(row%2)*18+Math.cos(idx*2.7)*11
      const y = 33+44*row+Math.sin(idx*.8)*11
      const k = .47+Math.abs(Math.cos(idx*1.7))*.27
      return at(x,y,k,idx%4?grass:oval(0,0,5,2,"#bde98b"),Math.sin(idx)*13)
    }))
    const clumps = [[7,71,.7],[68,166,.7],[344,172,.55],[14,291,.97],[376,342,.85],[40,497,.74],[339,531,.85],[132,573,.57],[372,81,.66]]
    return svg(bits + clumps.map(([x,y,k])=>at(x,y,k,tuft)).join("")
      +daisy(353,151,.73,"#fff9bd")+daisy(31,220,.69,"#fffdec")
      +daisy(374,465,.87,"#fffcec")+daisy(55,514,.8,"#fff6bb")
      +daisy(23,412,.52,"#fff9f4"),"0 0 400 620","land","none")
  }
  function bunny() {
    const face = "M-17-1C-35-44-13-51-6-12H5C9-54 34-43 17-2C42 37-41 37-17-1Z"
    return path(face,"#fffdf2")
      +path("M-22 12Q-2 28 16 15Q22 10 17-2Q26-26 20-36Q30-31 17-2C37 31-15 35-22 12","#f4cdad")
      +line("M-16-27L-13-17M16-27L13-17","#ff9c99",4.6)
      +line(face,ink,3.6)
      +wrap(oval(-6,5,2.4,3.5,ink)+oval(10,4.5,2.3,3.4,ink),'class="blink"')
      +path("M-.7 8Q2 7 5 8Q2 15-.7 8",ink)
      +oval(-13,10.5,3.6,2.3,"#ffab98")+oval(15,9.5,3.1,2.1,"#ffab98")
      +path("M-21-6Q-23-18-3-20Q17-21 21-8Q2-5-21-6Z","#37b4af",ink,3.3)
      +path("M-15-12Q-4-16 4-15Q13-15 17-9H-17Z","#297c89")
      +line("M-13-14L-9-15.5","#abf1d3",2.5)
      +path("M-19-8Q-4-11 19-9Q29-6 22-3Q14 0-19-3Z","#496079",ink,3)
      +dot(2,-14,3.4,"#ffce47",ink,1.5)+dot(1,-15,1.3,"#fff7b0")
  }
  const paints = {
    enamel:["#ffac72","#ff6546","#d93e34"],
    jade:["#96f4d0","#32c6ae","#16817f"],
    brass:["#fff394","#ffc43f","#d97520"],
    steel:["#a8cbd2","#69869b","#43516b"],
    timber:["#ffe1a2","#ffa354","#c35b2b"]
  }
  const paint = id => 'url(#rail-'+id+') '+paints[id][1]
  function finishes() {
    const bands = Object.entries(paints).map(([id,[light,mid,shade]])=>
      `<linearGradient id="rail-${id}" x1="0%" y1="0%" x2="8%" y2="100%"><stop stop-color="${light}"/><stop offset=".48" stop-color="${mid}"/><stop offset="1" stop-color="${shade}"/></linearGradient>`
    ).join("")
    const shadow = '<radialGradient id="rail-shadow"><stop stop-color="#533529" stop-opacity=".48"/><stop offset=".74" stop-color="#533529" stop-opacity=".26"/><stop offset="1" stop-color="#533529" stop-opacity="0"/></radialGradient>'
    return "<defs>"+bands+shadow+"</defs>"
  }
  function wheel(x,r) {
    const rim = dot(0,0,10,paint("steel"),ink,2)+dot(0,0,7.2,"#484259")
      +line("M-7-4Q-4-9 1-8","#d2e8e1",1.25)
    const bolts = wrap(dot(0,-6,1,"#a4a4b7")+dot(0,6,1,"#a4a4b7"),'class="wheel"')
    return at(x,89.5-r,r/10,rim+bolts+dot(0,0,4.6,paint("brass"),ink,1.45)+dot(-1,-1.7,1.45,"#fff5ba"))
  }
  function car(level) {
    const color = ["#e79355","#ffb14d","#ff8c68","#7bc986","#61c9df","#c39be0","#ffcd40"][level]
    const bracket = x => at(x,49,1,box(-3.9,0,7.8,25.6,1.5,color,ink,1.8)
      +line("M-2 2V20","#fff8cb",1.5)+dot(.5,5,1.45,ink)+dot(.5,20.5,1.45,ink))
    const side = path("M136 45L146 40V69Q146 72 140 76H134Z","#9f4d2d",ink,2.4)
    const body = box(4.5,44,136,32,3,color,ink,2.6)
      +path("M6 48H139V52H6ZM6 71H139V74.6H6Z","#72282746")
      +bracket(10)+bracket(137.8)
    const lip = path("M137 42L146 36Q149 35 149 39V41L142 48H137Z","#ffcc72",ink,2.3)
      +path("M141 43L148 37V41L141 47Z","#b85f38")
      +box(1.5,40.5,141,7.8,3,paint("timber"),ink,2.35)
      +line("M6 42.8H137","#fff0b0",1.7)
      +rep(level,i=>box(69-4.4*(level-1)+i*8.8,43,5.7,3,1.35,"#85402b"))
    return box(12,69,123,12,4,"#564052",ink,2)+wheel(26,10)+wheel(121,10)+side+body+lip
  }
  const loadOrder = [2,1,3,0,4,2,1,3]
  function load(pile) {
    return pile.map((id,i)=>{
      const col = loadOrder[i]
      const edge = Math.abs(col-2)
      return use("crop"+id,9+col*25,i<5?16-edge:3.5+edge*2.7,31)
    }).join("")
  }
  function rails() {
    return svg(rep(23,i=>box(i*18+1,85,9,12,2,"#ba9663"))+box(-2,88,404,5,1,"#846453")+box(-2,87,404,2,1,"#dec087"),"0 0 400 100","rails","none")
  }
  function cab() {
    const wall = path("M159 28L166 22H210V61L204 68H159Z","#b43630",ink,2.6)
      +box(159,26,46,42,4,paint("enamel"),ink,2.6)
      +box(164,31,36,31,5,"#754038",ink,2.4)
      +path("M165 39V35H199V40Z","#542938")
    const roof = path("M154 25Q154 19 163 16Q185 9 208 16Q216 19 216 24Q215 27 208 29L157 30Q154 30 154 25Z",paint("enamel"),ink,2.7)
      +path("M155.5 26Q182 20 209 25L214.5 22Q215 25 208 27.5L157 28.5Q155 28.5 155.5 26","#bb3530")
      +line("M160 21Q177 13 201 17","#ffdd99",2.5)
    const paw = x => oval(x,61,4.7,3.8,"#fff4dd",ink,1.9)
    return wall+roof+at(182,42,.86,bunny())+paw(170)+paw(194)
  }
  function boiler() {
    const stack = path("M232 25H248L246 44H234Z",paint("steel"),ink,2.6)
      +line("M236 29L237 38","#b6dadd",2)
      +path("M229 20Q240 14 251 20V26C249 30 230 30 229 26Z",paint("brass"),ink,2.4)
      +oval(240,20.5,10.8,3.6,"#ffdd72",ink,2.2)+oval(240,20,7.3,1.85,"#5e3937")
    const dome = path("M213 43V35C213 26 226 26 226 35V43Z",paint("brass"),ink,2.4)
      +line("M216 35Q216 32 219 32","#fff9cc",1.9)
    const shell = path("M207 39H247Q254 39 254 52Q254 67 247 67H205Q199 66 199 54Q199 40 207 39Z",paint("jade"),ink,2.65)
      +path("M201 57Q215 64 246 58L247 65.5H205Q202 65 201 57","#167f78")
      +path("M216 39H224Q217 50 223 66H215Q209 50 216 39Z",paint("brass"),ink,2.2)
      +line("M226 44H238M206 44H209","#d6ffe2",2.8)
      +line("M216.5 46L218 42.5","#fffbd3",2.35)
    const cover = oval(248.5,53,8.5,13.8,paint("steel"),ink,2.6)
      +path("M248 42Q244 44 243.5 49","#def8fb")
      +oval(254,52.5,7.1,8.1,paint("brass"),ink,2.6)
      +oval(255.5,52,4,5,"#fffaaa")+dot(254,50,1.9,"#fff")
    return stack+dome+shell+cover
  }
  function chassis() {
    const pilot = path("M245 70H256L264 84L260 87H240Z",paint("enamel"),ink,2.6)
      +path("M255 73L263 84L259 85L252 73Z","#b53735")
      +line("M248 76L249 83M252 76L255 83","#833638",2)
    const beam = box(154,65,103,10,4,paint("enamel"),ink,2.7)
      +line("M158 68H248","#ffc485",1.8)
    const rod = line("M181 74.3L209 79.5",ink,6)+line("M181 74.3L209 79.5","#ffdda1",3.1)
      +dot(181,74.3,2.5,"#fff0c2")+dot(209,79.5,2,"#fff0c2")
    return box(163,70,89,12,4,"#4c3b4a",ink,2.5)+pilot+beam
      +wheel(181,15.2)+wheel(209,10)+wheel(234,10)+wrap(rod,'class="crank"')
  }
  function train() {
    const shade = oval(73,87,75,7.5,"url(#rail-shadow)")+oval(208,87,61,8.5,"url(#rail-shadow)")
    const link = line("M142 68H160",ink,6)+line("M144 67H158","#96adb5",2)
    const back = path("M2 42L9 35Q10 34 14 34H144Q150 34 148 39L141 45H4Z","#ffc66f",ink,2.4)
      +path("M7 42L13 37H143L138 42Z","#89472e")
    const freight = back+'<g id="heap"></g><g id="freight"></g>'
    const cloud = path("M-4 4C-10 4-10-3-5-3C-4-10 5-9 5-3C12-2 9 5 4 5Z","#fffdf2")
      +dot(-8,-5,1.8,"#fffdf2")
    const steam = at(240,19,1,rep(2,i=>wrap(at(0,0,i===0?1:.68,cloud),'class="steam puff'+i+'"')))
    return svg(finishes()+shade+link+freight+steam+wrap(cab()+boiler(),'class="boiler"')+chassis(),"0 0 266 100","locomotive","none")
  }
  return {meadow,bunny,car,load,rails,train}
})()
