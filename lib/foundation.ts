import {photography} from "./photography";
export const name = "Sasya Shyamale Foundation";
export const email = "contact@sasyashyamale.org";
export const phone = "+91 99168 14012";
export const facebook = "https://www.facebook.com/profile.php?id=61597501680170";
export const categories = ["Education","Community Development","Social Welfare","Environment"] as const;
export const initiatives = [
 {id:"education",title:"Education",image:photography["craft-skills"].src,photo:photography["craft-skills"],description:"Creating pathways to learning and opportunity.",detail:"We aim to make learning easier to access through educational support, mentorship and opportunities that build confidence.",focus:["Educational support","Mentorship","Learning opportunities"]},
 {id:"community",title:"Community Development",image:photography["community-garden"].src,photo:photography["community-garden"],description:"Strengthening communities from within.",detail:"Our focus is bringing people together, encouraging local skills and supporting inclusive development led by communities.",focus:["Community participation","Local skills","Shared opportunity"]},
 {id:"welfare",title:"Social Welfare",image:photography["village-community"].src,photo:photography["village-community"],description:"Care, support and dignity for people in need.",detail:"We seek to connect vulnerable individuals and families to meaningful support while respecting their dignity and independence.",focus:["Compassionate support","Dignity and inclusion","Community care"]},
 {id:"environment",title:"Environment",image:photography["tree-planting-team"].src,photo:photography["tree-planting-team"],description:"Caring for the planet, one action at a time.",detail:"We promote environmental awareness, responsible habits and collective action to safeguard the natural world.",focus:["Environmental awareness","Plantation and greenery","Responsible stewardship"]},
];
export const nav = [{href:"/",label:"Home"},{href:"/about",label:"About"},{href:"/initiatives",label:"Our work"},{href:"/gallery",label:"Gallery"},{href:"/partners",label:"Partners"},{href:"/blog",label:"Blog"},{href:"/contact",label:"Contact"}];
export const topics = ["General enquiry","Volunteering","Partnerships","Supporting the foundation","Media & PR"];
export const legacyGallery = [
{id:"lamp",title:"Lighting the lamp",category:"Community Development",alt:"Guests gather on stage for a ceremonial lamp lighting",src:"/images/lamp.webp",summary:"An activity photograph shared on the foundation’s public Facebook page.",isSmall:false},
{id:"sapling",title:"Caring for a sapling",category:"Environment",alt:"A volunteer waters a young sapling outdoors",src:"/images/sapling.webp",summary:"Original image available only in thumbnail resolution.",isSmall:true}
];
