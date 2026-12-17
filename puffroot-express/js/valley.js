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
    return path("M-17-1C-35-42-13-52-6-12H5C8-53 33-44 17-2C42 37-41 37-17-1Z","#fffaf0",ink,3.8)
      +line("M-16-26L-13-17M15-26L13-17","#ffa5a1",4)
      +wrap(oval(-8,5,2.4,3.6,ink)+oval(8,5,2.4,3.6,ink),'class="blink"')
      +path("M-3 8H3Q0 14-3 8",ink)
      +oval(-14,11,3.5,2.3,"#ffb5a5")+oval(14,11,3.5,2.3,"#ffb5a5")
      +path("M-21-6Q-23-19-2-19Q19-19 20-8Q3-5-21-6Z","#448f9a",ink,3.4)
      +box(-19,-8,44,6,3,"#546779",ink,3.2)+dot(2,-13,3,"#ffd36a")
  }
  const wheel = (x,r) => at(x,90-r,1,wrap(dot(0,0,r,"#60616a",ink,2.7)+dot(0,0,r*.5,"#f9d9a1",ink,2.3)+dot(0,-r*.77,1.3,"#ada5a1"),'class="wheel"'))
  function car(level) {
    const color = ["#df9060","#f5af64","#f99b79","#85c995","#78c7d7","#c9a2df","#ffcd4c"][level]
    return wheel(26,10)+wheel(124,10)
      +box(5,45,140,31,4,color,ink,2.7)
      +box(1.5,41,147,7,2.8,"#ffcc89",ink,2.6)
      +line("M14 50V74M136 50V74",ink,2.2)
      +rep(level,i=>box(50+i*8.6,43,5.6,3,1,"#98643e"))
  }
  function load(pile) {
    return pile.map((id,i)=>use("crop"+id,8+i%5*25+(i>4?15:0),(i<5?22:8)+i%2*3,31)).join("")
  }
  function rails() {
    return svg(rep(23,i=>box(i*18+1,85,9,12,2,"#ba9663"))+box(-2,88,404,5,1,"#846453")+box(-2,87,404,2,1,"#dec087"),"0 0 400 100","rails","none")
  }
  function train() {
    const house = box(160,28,49,41,4,"#f57559",ink,2.7)
      +box(166,33,37,29,4,"#ffe7b0",ink,2.6)
      +box(155,20,59,9,4,"#fd7a61",ink,2.7)
      +at(184,43,.84,bunny())
    const nose = box(234,28,14,20,2,"#587481",ink,2.7)
      +box(230,23,22,8,2,"#ffcc57",ink,2.7)
      +box(204,41,48,28,7,"#54c5ad",ink,2.7)
      +box(212,41,7,27,2,"#ffce67",ink,2.6)
      +box(245,42,10,26,4,"#688894",ink,2.7)
      +dot(254,54,6,"#ffde65",ink,2.7)
    const base = box(154,65,103,10,4,"#fa7f60",ink,2.7)
      +path("M245 74H257L264 87H240Z","#fa7f60",ink,2.7)
      +wheel(181,15)+wheel(209,10)+wheel(234,10)
      +line("M181 75L209 80","#f4e3ba",3.3)
    const puff = at(241,21,1,rep(2,i=>wrap(dot(0,0,i===0?5:3.5,"#fffcf0"),'class="steam puff'+i+'"')))
    return svg(line("M143 67H159",ink,5)+'<g id="heap"></g><g id="freight"></g>'
      +puff+wrap(house+nose,'class="boiler"')+base,"0 0 266 100","locomotive","none")
  }
  return {meadow,bunny,car,load,rails,train}
})()
