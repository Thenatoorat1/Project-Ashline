import zipfile, pickle, numpy as np, sys, onnx
from onnx import helper, TensorProto, numpy_helper
zf=zipfile.ZipFile(sys.argv[1]); prefix=zf.namelist()[0].split('/')[0]
class Storage:
    def __init__(s,key,dtype): s.key=key; s.dtype=dtype
def rebuild(storage, offset, size, stride, *a):
    buf=np.frombuffer(zf.read(f'{prefix}/data/{storage.key}'),dtype=np.float32)
    n=int(np.prod(size)) if size else 1
    return buf[offset:offset+n].reshape(size).copy()
class U(pickle.Unpickler):
    def find_class(s,mod,name):
        if name=='_rebuild_tensor_v2': return rebuild
        if name=='FloatStorage': return 'f'
        if mod=='collections' and name=='OrderedDict':
            import collections; return collections.OrderedDict
        return super().find_class(mod,name)
    def persistent_load(s,pid): return Storage(pid[2],pid[1])
sd=U(zf.open(f'{prefix}/data.pkl')).load()
sd=sd.get('params_ema',sd.get('params',sd))
idx=sorted({int(k.split('.')[1]) for k in sd})
nodes=[];inits=[];cur='x'
for i in idx:
    w=sd[f'body.{i}.weight']
    if w.ndim==4:
        inits+= [numpy_helper.from_array(w,f'w{i}'),numpy_helper.from_array(sd[f'body.{i}.bias'],f'b{i}')]
        nodes.append(helper.make_node('Conv',[cur,f'w{i}',f'b{i}'],[f'c{i}'],pads=[1,1,1,1])); cur=f'c{i}'
    else:
        inits.append(numpy_helper.from_array(w.reshape(-1,1,1),f'p{i}'))
        nodes.append(helper.make_node('PRelu',[cur,f'p{i}'],[f'a{i}'])); cur=f'a{i}'
nodes.append(helper.make_node('DepthToSpace',[cur],['ps'],blocksize=4,mode='CRD'))
inits.append(numpy_helper.from_array(np.array([1,1,4,4],np.float32),'sc'))
nodes.append(helper.make_node('Resize',['x','','sc'],['up'],mode='nearest'))
nodes.append(helper.make_node('Add',['ps','up'],['y']))
g=helper.make_graph(nodes,'sr',[helper.make_tensor_value_info('x',TensorProto.FLOAT,[1,3,None,None])],[helper.make_tensor_value_info('y',TensorProto.FLOAT,[1,3,None,None])],inits)
m=helper.make_model(g,opset_imports=[helper.make_opsetid('',13)]); m.ir_version=8
onnx.save(m,sys.argv[2]); print('ok',len(idx))
