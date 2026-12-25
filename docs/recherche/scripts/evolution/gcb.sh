c(){ python3 -c "import pandas as pd;print(pd.Timestamp('$1').timestamp())"; }
for y in 2022 2023 2024 2025 2026; do OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 CUT=$(c $y-01-01) FIN=$(c $((y+1))-01-01) SEC=17 NS=16 TAG=z$y python3 -W ignore gcb.py > gcb-$y.out 2>&1; done; echo tout > gcb.fini
