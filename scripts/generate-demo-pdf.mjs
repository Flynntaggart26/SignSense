import fs from 'node:fs';
const escape=value=>value.replaceAll('\\','\\\\').replaceAll('(','\\(').replaceAll(')','\\)');
const rgb=(r,g,b)=>`${r} ${g} ${b}`;
const text=(font,size,x,y,color,value)=>`${rgb(...color)} rg BT /F${font} ${size} Tf 1 0 0 1 ${x} ${y} Tm (${escape(value)}) Tj ET\n`;
const rect=(x,y,w,h,color)=>`${rgb(...color)} rg ${x} ${y} ${w} ${h} re f\n`;
const circle=(cx,cy,r,color)=>{const k=r*.55228475;return `${rgb(...color)} rg ${cx-r} ${cy} m ${cx-r} ${cy+k} ${cx-k} ${cy+r} ${cx} ${cy+r} c ${cx+k} ${cy+r} ${cx+r} ${cy+k} ${cx+r} ${cy} c ${cx+r} ${cy-k} ${cx+k} ${cy-r} ${cx} ${cy-r} c ${cx-k} ${cy-r} ${cx-r} ${cy-k} ${cx-r} ${cy} c f\n`;};
const chimney=(x,y,s,stone,shade,cap)=>`${rgb(...stone)} rg ${x} ${y} m ${x+7*s} ${y+28*s} ${x+4*s} ${y+52*s} ${x+12*s} ${y+73*s} c ${x+16*s} ${y+83*s} ${x+17*s} ${y+90*s} ${x+24*s} ${y+94*s} c ${x+31*s} ${y+91*s} ${x+34*s} ${y+83*s} ${x+35*s} ${y+70*s} c ${x+40*s} ${y+43*s} ${x+42*s} ${y+20*s} ${x+48*s} ${y} c h f ${rgb(...shade)} rg ${x+26*s} ${y+90*s} m ${x+32*s} ${y+78*s} ${x+31*s} ${y+50*s} ${x+40*s} ${y+12*s} l ${x+48*s} ${y} l ${x+23*s} ${y} l h f ${rgb(...cap)} rg ${x+8*s} ${y+89*s} m ${x+12*s} ${y+101*s} ${x+32*s} ${y+104*s} ${x+40*s} ${y+91*s} c ${x+39*s} ${y+87*s} ${x+13*s} ${y+84*s} ${x+8*s} ${y+89*s} c f 0.94 0.78 0.56 RG 1.1 w ${x+12*s} ${y+81*s} m ${x+18*s} ${y+77*s} ${x+22*s} ${y+78*s} ${x+27*s} ${y+80*s} c S ${x+12*s} ${y+66*s} m ${x+20*s} ${y+61*s} ${x+26*s} ${y+64*s} ${x+34*s} ${y+67*s} c S ${x+11*s} ${y+50*s} m ${x+20*s} ${y+46*s} ${x+26*s} ${y+48*s} ${x+37*s} ${y+52*s} c S ${x+8*s} ${y+31*s} m ${x+17*s} ${y+27*s} ${x+29*s} ${y+30*s} ${x+42*s} ${y+34*s} c S\n`;
const balloon=(cx,cy,r,color,shade)=>`${rgb(...color)} rg ${cx} ${cy-r} m ${cx-r*.56} ${cy-r*.38} ${cx-r*.82} ${cy+r*.3} ${cx-r*.5} ${cy+r*.73} c ${cx-r*.25} ${cy+r*1.05} ${cx+r*.25} ${cy+r*1.05} ${cx+r*.5} ${cy+r*.73} c ${cx+r*.82} ${cy+r*.3} ${cx+r*.56} ${cy-r*.38} ${cx} ${cy-r} c f ${rgb(...shade)} rg ${cx} ${cy-r} m ${cx+r*.56} ${cy-r*.38} ${cx+r*.82} ${cy+r*.3} ${cx+r*.5} ${cy+r*.73} c ${cx+r*.25} ${cy+r*1.05} ${cx} ${cy+r*.95} ${cx} ${cy+r*.95} c f 0.93 0.89 0.77 RG .8 w ${cx} ${cy-r+2} m ${cx} ${cy+r*.8} l S ${cx-r*.18} ${cy-r*.82} m ${cx-r*.22} ${cy+r*.35} l S ${cx+r*.18} ${cy-r*.82} m ${cx+r*.22} ${cy+r*.35} l S ${cx-r*.12} ${cy-r*.25} m ${cx-r*.19} ${cy+r*.46} l S ${cx+r*.12} ${cy-r*.25} m ${cx+r*.19} ${cy+r*.46} l S 0.28 0.31 0.27 RG ${cx-r*.2} ${cy-r*.1} m ${cx-r*.18} ${cy-r*.45} l S ${cx+r*.2} ${cy-r*.1} m ${cx+r*.18} ${cy-r*.45} l S ${cx-2} ${cy-r*.54} m ${cx+2} ${cy-r*.54} l S 0.28 0.31 0.27 rg ${cx-2} ${cy-r*.54} 4 3 re f\n`;
const ridge=(points,color)=>`${rgb(...color)} rg ${points} f\n`;
let p1='';
p1+=rect(0,0,612,792,[.98,.97,.93]);
p1+=text(3,8,54,754,[.39,.43,.37],'FIELD NOTES / GEOGRAPHY                                      01    ANATOLIA');
p1+=text(2,34,52,707,[.13,.23,.19],'Türkiye, in layers');
p1+=text(1,13,54,682,[.40,.43,.38],'A field guide to the peninsula of crossings');
p1+=`0.75 0.72 0.64 RG 54 667 m 558 667 l S\n`;
// Original vector panorama: warm sky, layered ridges and Cappadocian fairy chimneys.
p1+=rect(54,382,504,260,[.83,.87,.80]);
p1+=rect(54,382,504,88,[.91,.84,.68]);
p1+=circle(466,573,31,[.86,.66,.34]);
p1+=circle(466,573,41,[.86,.66,.34]);
// Small striped balloons lift the scale of the valley and catch the dawn light.
p1+=balloon(170,584,12,[.75,.38,.26],[.57,.29,.23]);
p1+=balloon(277,602,9,[.27,.48,.42],[.19,.38,.34]);
p1+=`0.34 0.36 0.32 RG .7 w 169 568 m 169 558 l S 277 592 m 277 582 l S 0.28 0.31 0.27 rg 166 557 6 3 re f 274 581 6 3 re f\n`;
// distant ridgeline and folded hills
p1+=ridge('54 467 m 99 515 128 507 165 484 c 204 458 233 521 278 489 c 319 460 357 475 394 494 c 444 520 480 470 558 504 l 558 382 l 54 382 l h',[.52,.62,.55]);
p1+=ridge('54 440 m 99 473 145 461 190 439 c 234 418 270 469 317 445 c 366 419 405 469 447 442 c 490 416 518 455 558 449 l 558 382 l 54 382 l h',[.32,.49,.40]);
p1+=ridge('54 416 m 104 445 146 416 198 421 c 244 425 269 449 322 421 c 374 395 406 442 455 421 c 494 404 526 425 558 417 l 558 382 l 54 382 l h',[.20,.38,.32]);
// wind-carved stone pinnacles
p1+=chimney(115,410,.68,[.79,.62,.42],[.64,.49,.35],[.53,.40,.30]);
p1+=chimney(164,409,.88,[.83,.67,.46],[.66,.51,.37],[.59,.43,.31]);
p1+=chimney(225,407,.62,[.76,.59,.42],[.60,.46,.34],[.50,.39,.30]);
p1+=chimney(336,407,.78,[.84,.68,.47],[.67,.52,.37],[.58,.43,.31]);
p1+=chimney(391,405,.92,[.77,.61,.42],[.62,.48,.35],[.51,.39,.29]);
p1+=chimney(458,407,.63,[.83,.67,.46],[.66,.51,.36],[.56,.42,.30]);
// stone bands and fine contour lines
p1+=`0.91 0.79 0.57 RG 129 453 m 144 449 l S 129 444 m 145 440 l S 182 455 m 201 451 l S 184 446 m 201 442 l S 351 449 m 369 445 l S 353 439 m 370 435 l S 405 461 m 429 455 l S 406 449 m 428 443 l S 464 446 m 478 442 l S 464 436 m 478 432 l S\n`;
p1+=`0.95 0.93 0.82 RG 92 530 m 103 535 113 535 122 530 c S 510 520 m 520 524 529 523 535 519 c S 90 567 m 96 571 101 571 105 568 c S\n`;
p1+=circle(282,550,2,[.70,.46,.31]);p1+=circle(291,542,1.6,[.70,.46,.31]);p1+=circle(275,537,1.2,[.70,.46,.31]);
p1+=text(3,7,70,395,[.97,.95,.87],'CAPPADOCIA  /  CENTRAL ANATOLIA');
p1+=text(3,7,404,395,[.97,.95,.87],'38.64 N  ·  34.83 E');
// Editorial notes below the illustration
p1+=text(3,8,56,351,[.66,.38,.25],'01  /  A MEETING OF CONTINENTS');
p1+=text(1,16,56,331,[.19,.25,.21],'Anatolia links Europe and Asia across a high plateau;');
p1+=text(1,16,56,309,[.19,.25,.21],'folded ranges and long shores shape each local climate.');
p1+=text(3,8,56,278,[.66,.38,.25],'02  /  THE CENTRAL HIGHLANDS');
p1+=text(1,16,56,258,[.19,.25,.21],'Ankara rests above the plateau, where steppe stretches');
p1+=text(1,16,56,236,[.19,.25,.21],'between distant ranges and seasonal rains.');
p1+=`0.75 0.72 0.64 RG 54 91 m 558 91 l S\n`;
p1+=text(3,7,56,72,[.42,.44,.39],'SIGN SENSE   /   FIELD ATLAS');
p1+=text(3,7,524,72,[.42,.44,.39],'01');

let p2='';
p2+=rect(0,0,612,792,[.98,.97,.93]);
p2+=text(3,8,54,754,[.39,.43,.37],'FIELD NOTES / GEOGRAPHY                                      02    ANATOLIA');
p2+=text(2,30,52,705,[.13,.23,.19],'Water draws the map');
p2+=text(1,13,54,680,[.40,.43,.38],'The shores are never far from the story of the interior');
p2+=`0.75 0.72 0.64 RG 54 664 m 558 664 l S\n`;
// Custom map-like strip with three seas and a route line.
p2+=rect(54,492,504,130,[.88,.90,.83]);
p2+=ridge('54 492 m 54 543 96 537 128 558 c 159 579 198 557 235 565 c 277 574 302 535 343 549 c 382 563 421 544 456 559 c 492 574 527 541 558 552 l 558 492 l h',[.43,.57,.48]);
p2+=ridge('54 492 m 54 522 95 514 129 536 c 162 556 199 536 234 544 c 273 554 302 516 343 529 c 383 541 421 522 456 538 c 494 552 527 521 558 531 l 558 492 l h',[.22,.42,.35]);
p2+=`0.88 0.70 0.40 RG 102 544 m 165 526 198 560 255 543 c 305 528 348 548 405 535 c 453 524 475 553 520 540 c S\n`;
p2+=circle(163,535,4,[.77,.38,.23]);p2+=circle(405,535,4,[.77,.38,.23]);
p2+=text(3,8,75,506,[.96,.95,.87],'AEGEAN');p2+=text(3,8,259,506,[.96,.95,.87],'ANATOLIAN PLATEAU');p2+=text(3,8,454,506,[.96,.95,.87],'BLACK SEA');
p2+=text(3,8,56,453,[.66,.38,.25],'03  /  A CITY BETWEEN WATERS');
p2+=text(1,16,56,433,[.19,.25,.21],'Istanbul meets the Bosporus, where the Black Sea flows');
p2+=text(1,16,56,411,[.19,.25,.21],'toward the Sea of Marmara along an old trade route.');
p2+=text(3,8,56,378,[.66,.38,.25],'04  /  MOUNTAINS AND COASTLINES');
p2+=text(1,16,56,358,[.19,.25,.21],'The Pontic Mountains rise north; the Taurus range');
p2+=text(1,16,56,336,[.19,.25,.21],'borders the south. Three seas shape a varied coast.');
p2+=text(3,8,56,303,[.66,.38,.25],'05  /  READ THE LANDSCAPE');
p2+=text(1,16,56,283,[.19,.25,.21],'Altitude, season and distance from the sea shape daily life.');
p2+=text(1,16,56,261,[.19,.25,.21],'Follow one passage at a time. Mark what stays with you.');
p2+=`0.75 0.72 0.64 RG 54 91 m 558 91 l S\n`;
p2+=text(3,7,56,72,[.42,.44,.39],'SIGN SENSE   /   FIELD ATLAS');
p2+=text(3,7,524,72,[.42,.44,.39],'02');

const stream=content=>`<< /Length ${Buffer.byteLength(content,'latin1')} >>\nstream\n${content}endstream`;
const objects=[
 '<< /Type /Catalog /Pages 2 0 R >>',
 '<< /Type /Pages /Kids [3 0 R 5 0 R] /Count 2 >>',
 '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R /F2 8 0 R /F3 9 0 R >> >> /Contents 4 0 R >>',
 stream(p1),
 '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R /F2 8 0 R /F3 9 0 R >> >> /Contents 6 0 R >>',
 stream(p2),
 '<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman /Encoding /WinAnsiEncoding >>',
 '<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold /Encoding /WinAnsiEncoding >>',
 '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'
];
let pdf='%PDF-1.4\n%âãÏÓ\n';const offsets=[0];
for(let i=0;i<objects.length;i++){offsets.push(Buffer.byteLength(pdf,'latin1'));pdf+=`${i+1} 0 obj\n${objects[i]}\nendobj\n`;}
const xref=Buffer.byteLength(pdf,'latin1');pdf+=`xref\n0 ${objects.length+1}\n0000000000 65535 f \n`;
for(const offset of offsets.slice(1))pdf+=`${String(offset).padStart(10,'0')} 00000 n \n`;
pdf+=`trailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
fs.writeFileSync('public/demo/notes.pdf',Buffer.from(pdf,'latin1'));
console.log(`Wrote ${Buffer.byteLength(pdf,'latin1')} byte two-page illustrated field note.`);
