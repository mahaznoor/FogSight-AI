"""Export an RGB [0,1] AOD-Net state dictionary and check numerical parity."""
import argparse
from pathlib import Path
import numpy as np
import onnx
import onnxruntime as ort
from safetensors.torch import load_file
import torch
from torch import nn
from torch.nn import functional as F


class AODnet(nn.Module):
    def __init__(self) -> None:
        super().__init__()
        self.conv1 = nn.Conv2d(3, 3, 1)
        self.conv2 = nn.Conv2d(3, 3, 3, padding=1)
        self.conv3 = nn.Conv2d(6, 3, 5, padding=2)
        self.conv4 = nn.Conv2d(6, 3, 7, padding=3)
        self.conv5 = nn.Conv2d(12, 3, 3, padding=1)
        self.b = 1

    def forward(self, image: torch.Tensor) -> torch.Tensor:
        x1 = F.relu(self.conv1(image))
        x2 = F.relu(self.conv2(x1))
        x3 = F.relu(self.conv3(torch.cat((x1, x2), dim=1)))
        x4 = F.relu(self.conv4(torch.cat((x2, x3), dim=1)))
        k = F.relu(self.conv5(torch.cat((x1, x2, x3, x4), dim=1)))
        return F.relu(k * image - k + self.b)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--checkpoint", type=Path, required=True)
    parser.add_argument("--output", type=Path, default=Path("public/models/aodnet.onnx"))
    args = parser.parse_args()

    model = AODnet().eval()
    state = (load_file(args.checkpoint) if args.checkpoint.suffix == ".safetensors"
             else torch.load(args.checkpoint, map_location="cpu", weights_only=True))
    model.load_state_dict(state, strict=True)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    tmp = args.output.with_suffix(".tmp")
    torch.onnx.export(model, torch.zeros(1,3,64,80), str(tmp), opset_version=17,
                      input_names=["input"], output_names=["output"], dynamo=False,
                      dynamic_axes={k: {2:"height",3:"width"} for k in ("input","output")})
    onnx.checker.check_model(str(tmp))
    session = ort.InferenceSession(tmp.read_bytes(), providers=["CPUExecutionProvider"])
    for h,w in [(135,240),(96,64)]:
        x = torch.rand(1,3,h,w)
        y = model(x).detach().numpy()
        out = session.run(None, {"input":x.numpy()})[0]
        assert np.isfinite(out).all()
        np.testing.assert_allclose(out,y,atol=1e-5,rtol=1e-4)
        print(h,w,"max error",np.abs(y-out).max())
    tmp.replace(args.output)


if __name__ == "__main__":
    main()
