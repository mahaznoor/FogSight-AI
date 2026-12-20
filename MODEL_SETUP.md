# Model provenance

The bundled model was trained locally using the existing five-convolution AOD-Net implementation. No external checkpoint was imported. The [previous candidate](https://github.com/weberwcwei/AODnet-by-pytorch/tree/3330478481b04f7cfdf696a3e5b1bc7e12970cc8) uses whole-object serialization and I could not verify redistribution rights. The MIT-tagged [AXERA collection](https://huggingface.co/AXERA-TECH/ImageDehazing/tree/main) includes hardware-specific AXModel files for AOD-Net and LightDehazeNet. Those binaries cannot directly supply the PyTorch reference or browser ONNX graph.

Training uses [Dense-Haze](https://data.vision.ee.ethz.ch/cvl/ntire19/dense-haze/), C. O. Ancuti, C. Ancuti, M. Sbert and R. Timofte, Dense haze, a benchmark for image dehazing with dense-haze and haze-free images, ICIP 2019. The authors permit image use and publication with citation. Additional dataset citation requested by the authors: C. O. Ancuti, C. Ancuti, R. Timofte and L. Van Gool, NTIRE 2019 Image Dehazing Challenge Report, CVPR Workshops, 2019. No dataset images are served. No separate distribution license has been assigned to this project's weights. The ONNX file is the project’s own trained output. Dataset permissions do not grant a downstream license to these weights.

RGB float32 NCHW, range 0 to 1, dynamic height and width. Output is clipped for display. Model SHA-256 is 0790638D41DA50A2615667231DF89CF7CD977BEC0B51A361F788CA208E1E4DA0.

Optional reproduction from the project root using Python 3.11. Training overwrites the local checkpoint and successful export replaces the model. Rebuild afterward. Use only trusted state dictionaries matching this architecture and scaling.

~~~powershell
python -m venv .venv
.\.venv\Scripts\python -m pip install torch==2.6.0 onnx onnxruntime pillow numpy safetensors
New-Item -ItemType Directory -Force artifacts
curl.exe -fL https://data.vision.ee.ethz.ch/cvl/ntire19/dense-haze/files/Dense_Haze_NTIRE19.zip -o artifacts/dense.zip
.\.venv\Scripts\python scripts/train.py
.\.venv\Scripts\python scripts/export_aodnet.py --checkpoint artifacts/local.safetensors
npm.cmd run build
~~~
