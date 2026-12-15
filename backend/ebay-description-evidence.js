// Seller description is untrusted evidence, not instructions or verified facts.
// Deliberately accept only plain text and simple formatting without attributes.
// Do not execute markup, fetch linked content, or silently truncate evidence.
const MAX_RAW=16000,MAX_TEXT=6000;
const entities={nbsp:" ",amp:"&",quot:'"',apos:"'",lt:"<",gt:">"};
export function extractSellerDescriptionEvidence(value){
 if(typeof value!=="string"||!value.trim()||value.length>MAX_RAW)return "";
 // Reject complex/active markup, hidden styles, links, and malformed tags.
 let text=value.replace(/<\/?(?:p|div|ul|ol|li|h[1-6])\s*>|<br\s*\/?>/gi,"\n")
  .replace(/<\/?(?:span|b|strong|i|em|u)\s*>/gi," ");
 if(/[<>]/.test(text))return "";
 text=text.replace(/&(?:([a-z]+)|#(\d{1,7})|#x([0-9a-f]{1,6}));/gi,(whole,name,dec,hex)=>{
  if(name)return Object.hasOwn(entities,name.toLowerCase())?entities[name.toLowerCase()]:whole;
  const code=dec?Number(dec):parseInt(hex,16);
  return code>0&&code<=0x10ffff&&!(code>=0xd800&&code<=0xdfff)?String.fromCodePoint(code):" ";
 });
 // An encoded tag or unknown entity is ambiguous: fall back to short evidence.
 if(/[<>]|&(?:[a-z]+|#\w+);/i.test(text))return "";
 // Preserve field boundaries only for a short, fully labelled list.
 // A line wrap in prose must never detach "not" from a claim or turn
 // quoted examples into independent assertions.
 const lines=text.split(/[\r\n]+/).map(line=>line.replace(/[\u0000-\u001f\u007f\s]+/g," ").trim()).filter(Boolean);
 const field=/^(?:edition|region(?: code)?|contents|includes|(?:games|titles)(?: included)?|manual|case|box|disc|disk|postage|shipping|delivery)\s*:\s*\S/i;
 const structured=lines.length>=2&&lines.length<=20&&lines.every(line=>field.test(line))&&
  !/\b(?:example|stock photo|possibly|unsure|cannot confirm|unknown|may|might|could|if|or|replacement|reproduction|replica)\b/i.test(text)&&!text.includes("?");
 text=lines.join(structured?"\n":" ");
 if(text.length>MAX_TEXT)return "";
 return text;
}
