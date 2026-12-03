(function () {
  'use strict';
  const colors = [[.29,.72,1], [1,.37,.53], [1,.69,.32], [.47,.43,1]];
  const tilt = .82, elevation = Math.sqrt(1 - tilt*tilt);
  const space = document.getElementById('space');
  const view = document.getElementById('game');
  const context = view.getContext('2d');
  const gl = space.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
  let height = 600, paintSpace, glResize, meshLoadError = false;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const shader = `
precision highp float;
uniform vec2 res;
uniform float height, moment, tint;
uniform vec4 worlds[3];
uniform vec3 kinds;
uniform sampler2D terrain;
float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p) {
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float nebula(vec2 p) {
  return .54*noise(p)+.25*noise(p*2.7+6.)+.14*noise(p*6.2)+.07*noise(p*16.);
}
vec3 palette(float n) {
  if(n<.5) return vec3(.23,.66,1.);
  if(n<1.5) return vec3(1.,.35,.49);
  if(n<2.5) return vec3(1.,.66,.25);
  return vec3(.51,.42,1.);
}
vec3 stars(vec2 p, float scale, float time) {
  vec2 cell=floor(p*scale), q=fract(p*scale)-.5;
  float n=hash(cell), d=length(q-vec2(hash(cell+4.),hash(cell-2.))*.62+.31);
  float core=exp(-d*d * (n>.985?520.:2300.));
  float shine=n>.986?exp(-d*19.)*.42:0.;
  return (core+shine)*step(.82,n)*(.68+.32*sin(time*1.1+n*83.))*mix(vec3(.48,.72,1),vec3(1.,.82,.74),step(.93,n));
}
void main() {
  vec2 uv=gl_FragCoord.xy/res;
  vec2 s=vec2(uv.x*900.,(1.-uv.y)*height);
  vec2 p=vec2(uv.x,(uv.y-.5)*height/900.);
  vec2 drift=vec2(moment*.00065,0.);
  float ribbon=exp(-pow((p.y+.145-p.x*.27+.20*(noise(p*4.)-.5))*6.4,2.));
  float fog=nebula(p*7.+vec2(9.,3.+tint)), fine=nebula(p*20.+fog*2.);
  vec3 mist=mix(vec3(.12,.19,.53),vec3(.31,.10,.39),noise(p*6.+tint));
  vec3 c=vec3(.019,.032,.072)+mist*ribbon*pow(fog,1.42)*(.55+fine);
  c+=stars(p+drift,122.,moment)*.59+stars(p+drift*.5,218.,moment)*.36;
  vec2 sun=vec2(102.,height*.31);
  float rays=length((s-sun)*vec2(.55,1.));
  c+=vec3(.26,.39,.66)*.12*exp(-rays*.009);
  for(int i=0;i<3;i++){
    vec4 body=worlds[i];
    if(body.z<=0.) continue;
    float kind=kinds[i];
    vec2 delta=(s-body.xy)/body.z;
    float rr=dot(delta,delta);
    vec3 hue=palette(kind);
    vec3 light=normalize(vec3(-.72,.59,.56));
    if(rr<1.) {
      vec3 n=vec3(delta.x,-delta.y,sqrt(1.-rr));
      float a=body.w;
      vec3 spin=vec3(cos(a)*n.x+sin(a)*n.z,n.y,-sin(a)*n.x+cos(a)*n.z);
      vec2 mapUV=vec2(.5+atan(spin.x,spin.z)/6.283185,.5-asin(spin.y)/3.141593);
      vec2 tile=vec2(mod(kind,2.),floor(kind*.5));
      float art=texture2D(terrain,(tile+.025+mapUV*.95)*.5).r;
      float detail=nebula(mapUV*vec2(38.,22.)+kind*7.);
      float band=sin(mapUV.y*95.+detail*4.)*.5+.5;
      float terrainMix=clamp(art*.46+detail*.66+band*step(1.5,kind)*step(kind,2.5)*.24,0.,1.);
      vec3 rock=mix(hue*.18,mix(hue,vec3(.92,.9,1.),.38),terrainMix);
      float daylight=max(dot(n,light),0.);
      float rim=pow(1.-n.z,3.)*(.30+max(dot(n,light),0.)*.70);
      vec3 shade=rock*(.22+daylight*.99)+hue*rim*.65;
      c=mix(c,shade,(1.-smoothstep(.972,1.,rr)));
    } else {
      float halo=exp(-(sqrt(rr)-1.)*10.);
      c+=hue*halo*.24;
    }
  }
  float vignette=1.-.33*dot(uv-.5,uv-.5);
  gl_FragColor=vec4(clamp(c*vignette,0.,1.),1.);
}
`;
  function init() {
    if (!gl) return;
    function compile(type, source) {
      const code=gl.createShader(type);
      gl.shaderSource(code,source);
      gl.compileShader(code);
      if (!gl.getShaderParameter(code,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(code));
      return code;
    }
    const program=gl.createProgram();
    gl.attachShader(program,compile(gl.VERTEX_SHADER,'attribute vec2 point; void main(){gl_Position=vec4(point,0.,1.);}'));
    gl.attachShader(program,compile(gl.FRAGMENT_SHADER,shader));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    const attribute=gl.getAttribLocation(program,'point');
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribPointer(attribute,2,gl.FLOAT,false,0,0);
    const texture=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,1,1,0,gl.RGB,gl.UNSIGNED_BYTE,new Uint8Array([105,105,105]));
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    const art = new Image();
    art.onload = () => gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,art);
    art.src='terrain.jpg';
    const uniforms = Object.fromEntries(['res','height','moment','tint','worlds[0]','kinds'].map(name=>[name,gl.getUniformLocation(program,name)]));
    glResize = () => {
      gl.viewport(0,0,space.width,space.height);
      gl.uniform2f(uniforms.res,space.width,space.height);
      gl.uniform1f(uniforms.height,height);
    };
    const data=new Float32Array(12), kinds=new Float32Array(3);
    paintSpace = (bodies,time,index) => {
      data.fill(0);
      bodies.forEach(({body,p}, i)=>{
        const q=project(p.x,p.y);
        data.set([q.x,q.y,body.r,time*(.20+i*.025)+i*1.4],i*4);
        kinds[i]=body.type;
      });
      gl.uniform4fv(uniforms['worlds[0]'],data);
      gl.uniform3fv(uniforms.kinds,kinds);
      gl.uniform1f(uniforms.moment,time);
      gl.uniform1f(uniforms.tint,index*.83);
      gl.drawArrays(gl.TRIANGLES,0,3);
    };
  }
  try { init(); } catch (error) { console.warn('WebGL scene unavailable',error); }
  space.addEventListener('webglcontextlost',event=>{event.preventDefault();paintSpace=null;glResize=null;if(!fallbackArt.src)fallbackArt.src='terrain.jpg';if(!nebulaArt.src)nebulaArt.src='nebula.jpg';});
  space.addEventListener('webglcontextrestored',()=>{
    try { init(); glResize?.(); } catch (error) { console.warn('WebGL scene unavailable',error); }
  });
  function resize() {
    const rect=view.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    height = 900*rect.height/rect.width;
    const px = Math.min(1.45,devicePixelRatio || 1);
    view.width = Math.round(rect.width*px);
    view.height = Math.round(rect.height*px);
    context.setTransform(view.width/900,0,0,view.height/height,0,0);
    space.width = Math.min(1150,view.width);
    space.height = Math.round(space.width*height/900);
    glResize?.();
  }
  new ResizeObserver(resize).observe(view);
  resize();
  function project(x,y,z=0) { return {x,y:height/2+(y-300)*tilt-z*elevation}; }
  function pointer(event) {
    const box=view.getBoundingClientRect();
    return {x:(event.clientX-box.left)*900/box.width,y:300+((event.clientY-box.top)/box.height-.5)*height/tilt};
  }
  function ring(x,y,r,stroke,dash=[]) {
    const p=project(x,y);
    context.beginPath();
    context.ellipse(p.x,p.y,r,r*tilt,0,0,Math.PI*2);
    context.strokeStyle=stroke;
    context.setLineDash(dash);
    context.stroke();
    context.setLineDash([]);
  }
  function polyline(points, color, width, dash=[], glow=0) {
    if (!points.length) return;
    context.beginPath();
    for (const [i,point] of points.entries()) {
      const p=project(point.x,point.y);
      if (i===0) context.moveTo(p.x,p.y);
      else context.lineTo(p.x,p.y);
    }
    context.strokeStyle=color;
    context.lineWidth=width;
    context.shadowBlur=glow;
    context.shadowColor=color;
    context.setLineDash(dash);
    context.stroke();
    context.setLineDash([]);
    context.shadowBlur=0;
  }
  function glow(x,y,r,color) {
    const g=context.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);
    g.addColorStop(1,'transparent');
    context.fillStyle=g;
    context.fillRect(x-r,y-r,r*2,r*2);
  }
  function label(x,y,text,color) {
    context.save();
    context.textAlign='center';
    context.font='600 13px ui-monospace, monospace';
    context.lineWidth=4;
    context.strokeStyle='#090e1b';
    context.strokeText(text,x,y);
    context.fillStyle=color;
    context.fillText(text,x,y);
    context.restore();
  }
  function drawMesh(model, center, size, angle, palette, azimuth=0) {
    if (!model) {
      if (!meshLoadError) { console.warn('Spacecraft model unavailable'); meshLoadError = true; }
      return;
    }
    const cos=Math.cos(angle), sin=Math.sin(angle);
    const vertices=model.vertices.map(([x,up,z])=>{
      const dx=z*cos-x*sin, dy=x*cos+z*sin;
      const p=project(center.x+dx*size,center.y+dy*size,up*size+azimuth);
      return {...p,depth:up*tilt+dy*elevation,dx,dy,up};
    });
    const lit=model.faces.map(([i,j,k,material])=>{
      const a=vertices[i],b=vertices[j],c=vertices[k];
      const ux=b.dx-a.dx,uy=b.dy-a.dy,uz=b.up-a.up;
      const vx=c.dx-a.dx,vy=c.dy-a.dy,vz=c.up-a.up;
      const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
      const length=Math.hypot(nx,ny,nz)||1;
      const light=.44+.56*Math.max(0,Math.abs((nx*.46-ny*.34+nz*.82)/length));
      return {a,b,c,material,light,depth:a.depth+b.depth+c.depth};
    }).sort((a,b)=>a.depth-b.depth);
    for(const {a,b,c,material,light} of lit) {
      const rgb=palette[material%palette.length];
      context.fillStyle='rgb('+rgb.map(channel=>Math.round(channel*light)).join(',')+')';
      context.strokeStyle=context.fillStyle;
      context.lineWidth=.55;
      context.beginPath();
      context.moveTo(a.x,a.y);
      context.lineTo(b.x,b.y);
      context.lineTo(c.x,c.y);
      context.closePath();
      context.fill();
      context.stroke();
    }
  }
  const stationPalette=[[125,158,198],[99,120,168],[133,241,255],[218,167,255],[206,228,251]];
  const shipPalette=[[171,200,239],[83,109,153],[139,242,255],[216,188,255],[229,235,255]];
  // Software projection keeps the spinning textured spheres when WebGL is unavailable.
  const sphereSize=144;
  const sphereRays=[];
  for(let y=0;y<sphereSize;y++) for(let x=0;x<sphereSize;x++) {
    const nx=(x+.5)/sphereSize*2-1, ny=1-(y+.5)/sphereSize*2;
    const r2=nx*nx+ny*ny;
    if(r2>=1) continue;
    const nz=Math.sqrt(1-r2);
    sphereRays.push({
      offset:4*(y*sphereSize+x), yaw:Math.atan2(nx,nz)/(2*Math.PI), lat:.5-Math.asin(ny)/Math.PI,
      light:.20+.95*Math.max(0,(-.72*nx+.59*ny+.56*nz)/1.09),
      rim:Math.pow(1-nz,3)*.65, alpha:Math.min(255,(1-r2)*sphereSize*150)
    });
  }
  const softwarePlanets=colors.map(()=>{
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=sphereSize;
    const ctx=canvas.getContext('2d');
    return {canvas,ctx,pixels:ctx.createImageData(sphereSize,sphereSize),rotation:Infinity};
  });
  let texturePixels;
  const fallbackArt=new Image();
  fallbackArt.onload=()=>{
    const tile=document.createElement('canvas');
    tile.width=tile.height=512;
    const ctx=tile.getContext('2d');
    ctx.drawImage(fallbackArt,0,0);
    texturePixels=ctx.getImageData(0,0,512,512).data;
    softwarePlanets.forEach(planet=>planet.rotation=Infinity);
  };
  if(!paintSpace) fallbackArt.src='terrain.jpg';
  function softSphere(body,p,time) {
    const q=project(p.x,p.y), texture=softwarePlanets[body.type];
    const base=colors[body.type], rotation=Math.floor(time*5)/5*.22;
    glow(q.x,q.y,body.r*1.52,'rgba('+base.map(value=>Math.round(value*255)).join(',')+',.64)');
    if(texture.rotation!==rotation) {
      const px=texture.pixels.data;
      const tileX=body.type%2*256, tileY=Math.floor(body.type/2)*256;
      for(const ray of sphereRays) {
        const u=(ray.yaw+.5+rotation/(2*Math.PI))%1;
        const col=Math.floor(tileX+7+u*241), row=Math.floor(tileY+7+ray.lat*241);
        const rock=texturePixels?texturePixels[(row*512+col)*4]/255:.5;
        const stripe=body.type===2 ? .53+.17*Math.sin(ray.lat*86+rock*2.7) : .59;
        const light=ray.light*(stripe+rock*.39);
        for(let c=0;c<3;c++) px[ray.offset+c]=Math.min(255,255*(base[c]*light+ray.rim*base[c]+rock*light*.21));
        px[ray.offset+3]=ray.alpha;
      }
      texture.ctx.putImageData(texture.pixels,0,0);
      texture.rotation=rotation;
    }
    context.drawImage(texture.canvas,q.x-body.r,q.y-body.r,body.r*2,body.r*2);
  }
  const nebulaArt=new Image();
  if(!paintSpace) nebulaArt.src='nebula.jpg';
  function softwareSpace(bodies,time) {
    context.fillStyle='#080e20';
    context.fillRect(0,0,900,height);
    if(nebulaArt.naturalWidth) context.drawImage(nebulaArt,0,0,900,height);
    for(let i=0;i<190;i++) {
      const x=(i*149.47)%900, y=(i*i*31.971)%height;
      const size=i%23===0?2:1;
      const pulse=.40+Math.sin(time*1.5+i*2.4)*.24;
      context.fillStyle='rgba(185,221,255,'+pulse+')';
      context.fillRect(x,y,size,size);
      if(size===2) glow(x+1,y+1,7,'#8dc6ff72');
    }
    for(const {body,p} of bodies) softSphere(body,p,time);
  }
  function render(level,state,{now,index,route,trail,forecast,aim,mode}) {
    const time=reducedMotion.matches?0:now;
    const bodies=level.bodies.map(body=>({body,p:Physics.pos(body,state.t)}));
    context.clearRect(0,0,900,height);
    if (paintSpace) paintSpace(bodies,time,index);
    else softwareSpace(bodies,time);
    const station=Physics.target(level,state.t);
    const forecastColor=forecast?.win?'#8cffcf':'#a6d9fc';
    context.lineWidth=1.2;
    for(const {body,p} of bodies) {
      ring(body.x,body.y,body.orbit,'#9cc8ff96',[2,4]);
      ring(p.x,p.y,body.r+9,'#94b2da53',[2,6]);
    }
    if(level.targetOrbit) ring(...level.station,level.targetOrbit.orbit,'#8cf8cb9f',[2,5]);
    ring(station.x,station.y,level.capture??Physics.CAPTURE,'#a5f8ee8f',[3,5]);
    ring(station.x,station.y,29+Math.sin(time*2.5)*3,'#a5f8ee43');
    ring(station.x,station.y,47+(time*16)%12,'#8aceff22');
    if (route) {
      polyline(route,forecastColor,2,[5,6],12);
      if(forecast?.win && level.targetOrbit) ring(forecast.x,forecast.y,10,'#8cffcf');
    }
    polyline(trail,'#57d6ff',2.4,[],14);
    if(aim) polyline([state,aim], forecastColor,2.3,[],12);
    if(aim) {
      const p=project(aim.x,aim.y);
      glow(p.x,p.y,16,'#99ecff80');
      context.fillStyle='#dafbff';
      context.fillRect(p.x-3,p.y-3,6,6);
    }
    const dest=project(station.x,station.y);
    glow(dest.x,dest.y,68,'#77caff50');
    drawMesh(window.SignalModels?.station,station,40,time*.22+.65,stationPalette,6);
    label(dest.x,dest.y+55,'СТАНЦИЯ','#b5f7f0');
    const craft=project(state.x,state.y);
    const direction=aim?Math.atan2(aim.y-state.y,aim.x-state.x):Math.atan2(state.vy,state.vx);
    if(mode==='fly'){
      const flicker=.8+Math.sin(time*32)*.19;
      glow(craft.x-12*Math.cos(direction),craft.y-10*Math.sin(direction),17*flicker,'#52d7ffca');
    }
    drawMesh(window.SignalModels?.ship,state,21,direction,shipPalette,4);
  }
  window.SignalScene={render,pointer};
})();
