// Canvas helpers, sunset wallpaper and toolbar icons, adapted from
// styles/desktop-stickman-studio so this film shares that style's desktop.
import { TAU, clamp, createRng, withAlpha } from "/core/runtime/motion.js";

export function createDesktopKit(c) {
const { sin } = Math;
function group(fn) { c.save(); fn(); c.restore(); }
function at(x,y,angle,scale,fn) {
  group(()=>{ c.translate(x,y); c.rotate(angle); c.scale(scale,scale); fn(); });
}
function opacity(a,fn) { if(a>0) group(()=>{ c.globalAlpha*=clamp(a); fn(); }); }
function gradient(x,y,u,v,...colors) {
  const g=c.createLinearGradient(x,y,u,v);
  colors.forEach((k,i)=>g.addColorStop(i/(colors.length-1),k));
  return g;
}
function paint(fill,stroke,w=1) {
  if(fill){c.fillStyle=fill;c.fill();}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke();}
}
function box(x,y,w,h,r,fill,stroke,lw) {
  c.beginPath(); c.roundRect(x,y,w,h,r); paint(fill,stroke,lw);
}
function oval(x,y,rx,ry,fill,stroke,lw) {
  c.beginPath(); c.ellipse(x,y,rx,ry,0,0,TAU); paint(fill,stroke,lw);
}
function dot(x,y,r,fill,stroke,lw) { oval(x,y,r,r,fill,stroke,lw); }
function path(points,fill,stroke,w) {
  c.beginPath(); c.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  if(fill)c.closePath();
  paint(fill,stroke,w);
}
const line=(pts,color,w=2)=>path(pts,null,color,w);
function light(x,y,r,color,strength=1) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,withAlpha(color,strength));g.addColorStop(1,withAlpha(color,0));
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}
function shade(blur,y,color,fn) {
  group(()=>{c.shadowBlur=blur;c.shadowColor=color;c.shadowOffsetY=y;fn();});
}
// Draw the wallpaper once per aspect, with overscan for parallax.
function wallpaper(w,h) {
  const canvas=document.createElement("canvas");
  canvas.width=w;canvas.height=h;
  const g=canvas.getContext("2d"), rng=createRng(126), horizon=.63*h, sun=.345*w;
  function poly(pts,color) {
    g.beginPath();for(const [x,y] of pts)g.lineTo(x,y);g.closePath();g.fillStyle=color;g.fill();
  }
  function band(y0,y1,stops) {
    const a=g.createLinearGradient(0,y0,0,y1);
    stops.forEach(([u,color])=>a.addColorStop(u,color));
    g.fillStyle=a;g.fillRect(0,y0,w,y1-y0);
  }
  band(0,horizon,[[0,"#171641"],[.31,"#593E90"],[.57,"#D36495"],[.76,"#FF9669"],[1,"#FFE49A"]]);
  const halo=g.createRadialGradient(sun,h*.475,0,sun,h*.475,h*.44);
  halo.addColorStop(0,"#FFFEC3");halo.addColorStop(.25,"#FF923A89");halo.addColorStop(1,"#FF526500");
  g.fillStyle=halo;g.fillRect(0,0,w,horizon);
  for(let i=0;i<155;i++){
    const x=rng()*w,y=rng()*.34*h,r=rng()*1.75;
    g.fillStyle="rgba(255,244,224,"+rng()*.86+")";g.fillRect(x-r,y-r,2*r,2*r);
    if(i%14===0){g.fillRect(x-.6,y-5,1.2,10);g.fillRect(x-4,y-.6,8,1.2);}
  }
  g.fillStyle="#FFFAC8";g.beginPath();g.arc(sun,h*.47,Math.min(w,h)*.092,0,TAU);g.fill();
  for(let i=0;i<44;i++) {
    const x=rng()*w, y=(.19+rng()*.35)*h, d=(.03+rng()**3*.25)*w;
    poly([[x-d,y],[x-d*.16,y-d*.035],[x+d*.15,y-d*.03],[x+d,y],[x+d*.4,y+2]],
        i%4?"#FFC18B44":"#FFE9AB99");
  }
  // Interrupted planes of light on the slopes, then pine ridges and water.
  for(let k=0;k<3;k++){
    const pts=[];
    for(let i=0;i<=72;i++){
      const x=i*w/72;
      const y=h*(.474+k*.062+.048*sin(9*i/72+2*k-1.42)+.025*sin(i*.37+k)+rng()*.033);
      pts.push([x,y]);
    }
    const base=["#AA527C","#6B437D","#3D3268"][k];
    poly([...pts,[w,horizon],[0,horizon]],base);
    for(let i=1;i<72;i++){
      const [x,y]=pts[i], [a,b]=pts[i-1];
      if((b-y)*(x-sun)>0)poly([[a,b],[x,y],[(a+x)/2+(sun-x)*.09,y+.065*h]],["#F788835E","#CB65974F","#84559966"][k]);
    }
  }
  band(horizon,h,[[0,"#F49288"],[.24,"#83497D"],[.67,"#343067"],[1,"#0C1334"]]);
  for(let i=0;i<500;i++){
    const z=rng(),x=sun+(rng()-.5)*w*(.17+z*.82),y=horizon+z*h*.37;
    g.fillStyle=Math.abs(x-sun)<w*(.032+z*.085)?"#FFCF78A6":"#FFCFA324";
    g.fillRect(x,y,(.004+rng()*.075)*w,1+rng()*3);
  }
  for(const side of [-1,1]){
    const col=side>0?"#181837":"#272048";
    for(let i=0;i<w;i+=4){
      const x=side<0?i:w-i, a=i/w;
      const y=h*(.568+a*(side<0?1.15:.58)+.026*sin(a*23+side));
      if(y>=h)continue;
      g.fillStyle=col;g.fillRect(x,y,5,h-y);
      const r=(rng()**3*.096+.015)*h;
      for(let j=0;j<=3;j++){
        const d=r*(.06+j*.036), bottom=y-r*(.56-.19*j);
        poly([[x-d,bottom],[x,bottom-r*.48],[x+d,bottom]],col);
      }
    }
  }
  return canvas;
}
function icon(name,x,y,sz,col,fill) {
  at(x,y,0,sz/32,()=>{
    switch(name) {
      case "pointer": path([-10,-14,-9,9,-3,4,3,15,9,12,3,1,12,0],col); break;
      case "pen":
        path([-12,12,-7,-5,5,-10,11,-4,6,8],fill,col,2.6);
        line([-12,12,-1,1],col,2.4);dot(-1,1,3,col);line([6,-14,15,-5],col,4);break;
      case "brush":
        path([-4,7,-7,3,9,-14,14,-10],col);
        path([-7,5,-3,9,-7,14,-16,14,-12,7],col);break;
      case "hand":
        line([-5,12,-14,1,-10,-2,-5,2,-5,-11,-1,-11,0,-3,1,-14,5,-14,5,-3,8,-10,11,-9,11,4,7,12,-5,12],col,2.5);break;
      case "play":path([-9,-13,13,0,-9,13],col);break;
      case "code":line([-8,-7,-15,0,-8,7],col,3);line([8,-7,15,0,8,7],col,3);line([4,-12,-4,12],col,3);break;
      case "layers":
        path([-15,-5,0,-13,15,-5,0,3],col);
        for(let i=0;i<2;i++)line([-14,1+i*6,0,8+i*6,14,1+i*6],col,2.5);break;
      case "folder":path([-15,-11,-4,-11,0,-7,15,-7,15,11,-15,11],col);box(-15,-4,30,16,2,"#FFF6");break;
      case "photo":box(-13,-12,26,24,3,null,col,2.5);dot(6,-5,3,col);path([-13,6,-5,-3,1,4,5,0,13,9,-13,10],col);break;
      case "ring":dot(0,0,11,fill,col,3.5);break;
      case "bolt":path([2,-15,-12,2,-2,2,-4,15,12,-3,2,-3],col);break;
      case "music":line([-6,5,-6,-8,10,-12,10,4],col,3.5);dot(-10,7,5,col);dot(6,5,5,col);break;
      case "trash":path([-10,-6,10,-6,8,12,-8,12],col);line([-12,-10,12,-10],col,3);line([-5,-14,5,-14],col,3);break;
    }
  });
}
return { group, at, opacity, gradient, paint, box, oval, dot, path, line, light, shade, wallpaper, icon };
}
