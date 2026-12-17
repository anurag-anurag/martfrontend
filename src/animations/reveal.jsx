import { motion } from 'framer-motion';

export function RevealWords({text,enabled=true,intensity=55,depth=false}) {
  if(!enabled || !intensity)return text;
  const words=text.split(' ');
  const start=depth?{opacity:0,y:intensity*.2,rotateX:-42}:{opacity:0,y:intensity*.32};
  const end=depth?{opacity:1,y:0,rotateX:0}:{opacity:1,y:0};
  return <motion.span aria-hidden="true" initial="start" animate="shown" variants={{shown:{transition:{staggerChildren:.035}}}}>
    {words.map((word,index)=><span className={depth?'inline-block align-baseline':'inline-block overflow-hidden align-bottom'} key={index}>
      <motion.span className="inline-block" style={depth?{transformPerspective:750,originY:1}:undefined} variants={{start,shown:{...end,transition:{duration:.38,ease:[.2,.7,.3,1]}}}}>
        {word}{index<words.length-1?'\u00a0':''}
      </motion.span>
    </span>)}
  </motion.span>;
}
