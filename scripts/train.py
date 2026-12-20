"""Local AOD-Net experiment on paired Dense-Haze images, split by scene."""
from zipfile import ZipFile
from PIL import Image
import numpy as np
import torch
from safetensors.torch import save_file
from export_aodnet import AODnet

torch.manual_seed(13)
torch.set_num_threads(3)
archive = ZipFile("artifacts/dense.zip")


def frames(kind):
    files = sorted(p for p in archive.namelist() if p.lower().startswith(kind+"/") and p.endswith(".png"))
    assert len(files) == 55, files[:2]
    def decode(name):
        with archive.open(name) as f:
            return np.array(Image.open(f).convert("RGB").resize((240,136)))
    return torch.tensor(np.stack(list(map(decode,files)))).permute(0,3,1,2).float()/255


x, y = frames("hazy"), frames("gt")
model = AODnet()
with torch.no_grad():
    model.conv5.bias.fill_(1)
optimizer = torch.optim.Adam(model.parameters(), lr=0.002)
for step in range(800):
    patches = []
    for _ in range(8):
        i,a,b = (torch.rand(3)*torch.tensor([45,104,208])).long()
        patches.append((i,slice(None),slice(a,a+32),slice(b,b+32)))
    src, dst = [torch.stack([v[p] for p in patches]) for v in (x,y)]
    # Include clear patches to discourage changes in clear scenes.
    src[:2] = dst[:2]
    optimizer.zero_grad()
    loss = (model(src)-dst).abs().mean()
    loss.backward()
    optimizer.step()
    if step % 200 == 0:
        print(step, loss.item(), flush=True)

save_file(model.state_dict(), "artifacts/local.safetensors")
with torch.no_grad():
    for pred in (x[45:],model(x[45:]).clamp(0,1)):
        print("mean PSNR",(-10*torch.log10((pred-y[45:]).square().mean((1,2,3)))).mean().item())
