"""Rebuild class vectors from the pinned TIDY res/raw directory. No input images."""
import sys, hashlib, json
import numpy as np
import onnxruntime as ort
from pathlib import Path
root=Path(sys.argv[1])
if hashlib.sha256((root/"textual_quant.onnx").read_bytes()).hexdigest()!="1ebb71a5ea1897823a829af8fc8168c5cfff761969bb62aee1fafdf5a2788aba":
 raise ValueError("Unexpected text model digest")
v=json.loads((root/"vocab.json").read_text())
classes={
'disc':['a video game disc','a compact disc with a hole in the middle','a round dvd disc with the game logo on it','a cd in a plastic tray'],
'manual':['a paper instruction manual for a video game','a printed game booklet','a game instruction book with pages'],
'front':['the front cover of a boxed video game','a closed video game case with cover art','a video game box'],
'back':['the back of a video game case with small screenshots and a bar code','the back cover of a game box'],
'empty':['an empty dvd case without a disc','an empty plastic cd tray','an open empty game case'],
'both':['an open game case with a disc on the right and a booklet on the left','a video game disc and instruction manual side by side','a complete game with its box and booklet and disc'],
'lot':['a stack of video games','many different video game boxes in a collection'],
'other':['a wooden table','a video game console and controller','a screenshot of a video game','a piece of furniture','a shipping box','a blank image','a toy figure','a cable']}
def session(name):
 opts=ort.SessionOptions();opts.intra_op_num_threads=2
 return ort.InferenceSession(str(root/(name+'_quant.onnx')),opts)
def norm(x):return x/np.linalg.norm(x)
def tokenize(text):
 ids=[49406]
 for word in text.split():
  if word+'</w>' not in v:raise ValueError(word)
  ids.append(v[word+'</w>'])
 ids.append(49407)
 return {'input_ids':np.array([ids+[0]*(77-len(ids))],np.int32),'attention_mask':np.array([[1]*len(ids)+[0]*(77-len(ids))],np.int32)}
if __name__=='__main__':
 model=session('textual')
 out={k:norm(np.mean([norm(model.run(None,tokenize(prefix+t))[0][0]) for t in ts for prefix in ['','a photo of ']],axis=0)).round(7).tolist() for k,ts in classes.items()}
 Path(__file__).with_name("clip-prompts.json").write_text(json.dumps(
  {k:[round(i,7) for i in a] for k,a in out.items()},separators=(",",":"))+"\n")
