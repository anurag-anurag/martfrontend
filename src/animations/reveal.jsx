import { motion } from 'framer-motion';

export function RevealWords({text,enabled=true,intensity=55}) {
  if(!enabled || !intensity)return text;
  return <motion.span aria-hidden="true" initial="start" animate="shown" variants={{shown:{transition:{staggerChildren:.035}}}}>
    {text.split(' ').map((word,index)=><span className="inline-block overflow-hidden align-bottom" key={index}>
      <motion.span className="inline-block" variants={{start:{opacity:0,y:intensity*.32},shown:{opacity:1,y:0,transition:{duration:.38,ease:[.2,.7,.3,1]}}}}>{word}{index<text.split(' ').length-1?'\u00a0':''}</motion.span>
    </span>)}
  </motion.span>;
}
