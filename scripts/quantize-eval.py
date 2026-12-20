"""CPU experiment only. No output is written into public or dist."""
from pathlib import Path
from time import perf_counter
from zipfile import ZipFile
import numpy as np
import onnxruntime as ort
from onnxruntime.quantization import quantize_static, CalibrationDataReader, QuantFormat, QuantType
from PIL import Image

source = "public/models/aodnet.onnx"
candidate = "artifacts/quantized.onnx"
archive = ZipFile("artifacts/dense.zip")


def load(i, kind="hazy"):
    with archive.open(f"{kind}/{i:02}_{kind}.png") as f:
        rgb = np.array(Image.open(f).convert("RGB").resize((320,180)), dtype=np.float32)/255
    return np.ascontiguousarray(rgb.transpose(2,0,1)[None])


class Reader(CalibrationDataReader):
    def __init__(self):
        self.samples = iter(range(1,11))

    def get_next(self):
        i = next(self.samples,None)
        return {"input":load(i)} if i else None


quantize_static(source,candidate,Reader(),quant_format=QuantFormat.QDQ,per_channel=True,
                activation_type=QuantType.QUInt8,weight_type=QuantType.QInt8)
pairs=[(load(i),load(i,"GT")) for i in range(46,56)]
for path in (source,candidate):
    for level in (ort.GraphOptimizationLevel.ORT_DISABLE_ALL, ort.GraphOptimizationLevel.ORT_ENABLE_ALL):
        opts=ort.SessionOptions()
        opts.graph_optimization_level=level
        opts.intra_op_num_threads=3
        session=ort.InferenceSession(path,opts,providers=["CPUExecutionProvider"])
        times, scores=[], []
        for src,ref in pairs*3:
            start=perf_counter()
            pred=session.run(None,{"input":src})[0]
            times.append(1000*(perf_counter()-start))
            scores.append(-10*np.log10(np.mean((np.clip(pred,0,1)-ref)**2)))
        print(path,Path(path).stat().st_size,level.name,"median ms",np.median(times[10:]),"PSNR",np.mean(scores))
