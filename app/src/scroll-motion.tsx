'use client';

import type {ReactNode} from 'react';
import {motion,useReducedMotion,useScroll,useTransform,useSpring} from 'motion/react';

const easing=[0.22,1,0.36,1] as const;

/** Decorative reading progress: never captures touch, focus, or clicks. */
export function ScrollProgress(){
 const {scrollYProgress}=useScroll({trackContentSize:true});
 const reduced=useReducedMotion();
 const progress=useSpring(scrollYProgress,{stiffness:190,damping:32,mass:0.25});
 return <motion.div aria-hidden="true" className="scroll-progress" style={{scaleX:reduced?scrollYProgress:progress,originX:0}}/>;
}

/** Orbit artwork moves with the page; the heading and transaction UI remain still. */
export function HeroOrbit(){
 const {scrollY}=useScroll();
 const reduced=useReducedMotion();
 const rotation=useTransform(scrollY,[0,700],[0,65]);
 const drift=useTransform(scrollY,[0,700],[0,46]);
 const haloScale=useTransform(scrollY,[0,700],[1,1.16]);
 return <div className="hero-orbit" aria-hidden="true">
  <motion.div className="orbit-halo" style={{scale:reduced?1:haloScale}}/>
  <motion.svg className="orbit-drawing" viewBox="0 0 420 420" style={{y:reduced?0:drift}} fill="none">
   <defs>
    <linearGradient id="orbit-line" x1="45" y1="40" x2="360" y2="380" gradientUnits="userSpaceOnUse"><stop stopColor="#b5f3bf"/><stop offset="1" stopColor="#58b5c8" stopOpacity=".12"/></linearGradient>
    <radialGradient id="orbit-core"><stop stopColor="#b5f3bf" stopOpacity=".35"/><stop offset="1" stopColor="#65d4b0" stopOpacity="0"/></radialGradient>
   </defs>
   <circle cx="210" cy="210" r="174" stroke="#76b29a" strokeOpacity=".16" strokeDasharray="2 10"/>
   <circle cx="210" cy="210" r="137" stroke="#76b29a" strokeOpacity=".14"/>
   <circle cx="210" cy="210" r="90" stroke="#76b29a" strokeOpacity=".22" strokeDasharray="3 9"/>
   <motion.g style={{rotate:reduced?0:rotation,originX:.5,originY:.5}}>
    <ellipse cx="210" cy="210" rx="164" ry="67" transform="rotate(-36 210 210)" stroke="url(#orbit-line)" strokeWidth="1.6"/>
    <ellipse cx="210" cy="210" rx="164" ry="67" transform="rotate(36 210 210)" stroke="url(#orbit-line)" strokeWidth="1.6"/>
    <circle cx="75" cy="300" r="6" fill="#b5f3bf"/><circle cx="75" cy="300" r="14" stroke="#b5f3bf" strokeOpacity=".36"/>
    <circle cx="331" cy="310" r="5" fill="#76d8de"/><circle cx="331" cy="310" r="13" stroke="#76d8de" strokeOpacity=".35"/>
    <circle cx="340" cy="116" r="6" fill="#b5f3bf"/><circle cx="340" cy="116" r="14" stroke="#b5f3bf" strokeOpacity=".36"/>
   </motion.g>
   <circle cx="210" cy="210" r="75" fill="url(#orbit-core)"/>
   <circle cx="210" cy="210" r="43" fill="#14373e" stroke="#b5f3bf" strokeOpacity=".7"/>
   <path d="M192 223v-27l18 18 18-18v27" stroke="#b5f3bf" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
   <circle cx="60" cy="145" r="2.4" fill="#d7f4e1" fillOpacity=".5"/><circle cx="367" cy="252" r="2" fill="#d7f4e1" fillOpacity=".5"/><circle cx="252" cy="39" r="2.5" fill="#d7f4e1" fillOpacity=".4"/>
  </motion.svg>
  <span className="orbit-caption">01 / FUND &nbsp; • &nbsp; 02 / SUBMIT &nbsp; • &nbsp; 03 / RELEASE</span>
 </div>;
}

/** A once-only, short entrance. Opacity never falls below .72 for readable controls. */
export function RevealSection({children,className,id,label,delay=0}:{children:ReactNode;className:string;id?:string;label?:string;delay?:number}){
 const reduced=useReducedMotion();
 return <motion.section className={className} id={id} aria-label={label} initial={reduced?false:{opacity:.72,y:14}} whileInView={{opacity:1,y:0}} viewport={{once:true,amount:.12}} transition={{duration:reduced?0:.52,delay:reduced?0:delay,ease:easing}}>{children}</motion.section>;
}

export function ReceiptReveal({children,index}:{children:ReactNode;index:number}){
 const reduced=useReducedMotion();
 return <motion.div className="receipt" initial={reduced?false:{opacity:.65,x:-10}} whileInView={{opacity:1,x:0}} viewport={{once:true,amount:.24}} transition={{duration:reduced?0:.38,delay:reduced?0:Math.min(index*.045,.22),ease:easing}}>{children}</motion.div>;
}
