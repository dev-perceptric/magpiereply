import atexit
import os
import shutil
import tempfile
from pathlib import Path

# Parlant fixes its home directory when it is first imported. magpie_brain/parlant_host.py points it at
# $DATA_DIR/parlant; set both here, before any test module imports Parlant, so tests never write to /data or to the
# working directory whichever test imports Parlant first.
os.environ["DATA_DIR"] = tempfile.mkdtemp(prefix="magpie-brain-tests-")
os.environ["PARLANT_HOME"] = str(Path(os.environ["DATA_DIR"]) / "parlant")

atexit.register(shutil.rmtree, os.environ["DATA_DIR"], ignore_errors=True)
