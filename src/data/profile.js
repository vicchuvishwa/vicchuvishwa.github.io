export const PROFILE = {
  name: 'Vishwanath N',
  monogram: 'VN',
  role: 'B.Sc. (Blended) Physics · Year 2',
  university: 'Bharathiar University × Univ. of Melbourne',
  campus: 'CIA, Bharathiar University',
  city: 'Coimbatore, India',
  status: 'Year 2 · Four-Science Foundation → Year 3 Physics Major',
  email: 'vishwaboi88@gmail.com',
  github: 'https://github.com/vicchuvishwa',
  linkedin: 'https://www.linkedin.com/in/vishwanath-n-6b0023334',
};

export const STUDIES = [
  {
    id: 'pinn-cold-chain',
    num: '01',
    code: 'IDC 301 · PHY 301 · ESP32',
    discipline: 'Projects',
    featured: true,
    title: 'PINN Cold-Chain Telemetry',
    subtitle: '3rd-semester Scientific Computation & Modeling project predicting vaccine potency inside insulated boxes using Python & ESP32 probe data',
    year: 'Sem III Project',
    visual: 'thermal',
    equation: '∂T/∂t = α∇²T  ·  dP/dt = −k₀ exp(−Eₐ/RT) P',
    latex: String.raw`\frac{\partial T}{\partial t} = \alpha \nabla^2 T \qquad \frac{dP}{dt} = -k_0 \exp\!\left(-\frac{E_a}{RT}\right) P`,
    summary:
      '3rd-semester IDC 301 project (not a lab practical) pairing a Physics-Informed Neural Network (PINN) with ESP32 microcontroller telemetry and waterproof temperature probes to estimate heat ingress and remaining vaccine potency during cold-chain transport.',
    detail:
      'Trains a neural surrogate constrained directly by the transient heat-diffusion PDE and Arrhenius degradation kinetics on simulated transport profiles alongside hardware sensor logging — bridging physics modeling, chemistry kinetics, biological stability, and embedded instrumentation.',
    outcome: 'Python (PyTorch/NumPy) · PDE-constrained ML · ESP32 + waterproof temperature probes (simulation & sensor pipeline)',
  },
  {
    id: 'michelson',
    num: '02',
    code: 'PHY 302 · 402',
    discipline: 'Physics',
    title: 'Michelson & Quantum Bench',
    subtitle: 'He–Ne laser interferometry, electron e/m, photoelectric h & diffraction rings',
    year: 'Sem III–IV',
    visual: 'rings',
    equation: 'Δd = m · (λ / 2)  ·  eV₀ = hν − φ',
    latex: String.raw`\Delta d = m\,\frac{\lambda}{2} \qquad eV_0 = h\nu - \phi`,
    summary:
      'Precision modern-physics lab suite determining He–Ne laser wavelength (632.8 nm) via collapsing concentric Haidinger interference fringes alongside crossed-field electron e/m and stopping-potential measurements.',
    detail:
      'Draws from PHY 302 (Michelson interferometer, Rydberg constant, electron diffraction, Millikan oil drop) and PHY 402 (Anderson’s bridge, LCR transient response, Stefan’s law).',
    outcome: 'PHY 302 / 402 · Optics, electromagnetism & uncertainty propagation',
  },
  {
    id: 'interference',
    num: '03',
    code: 'PHY 401 · 402',
    discipline: 'Physics',
    title: 'Wave Superposition',
    subtitle: 'Two-source coherent interference, Fourier optics & grating dispersion',
    year: 'Sem IV',
    visual: 'slit',
    equation: 'ψ(x,y,t) = ψ₁ + ψ₂  ·  I ∝ |ψ|²',
    latex: String.raw`\psi(x,y,t) = \psi_1 + \psi_2 \qquad I \propto |\psi|^2`,
    summary:
      'GPU-accelerated scalar wave superposition resolving constructive antinodes and razor-sharp hyperbolic destructive nodal cancellation bands.',
    detail:
      'Connects PHY 401 Huygens–Fresnel / Fraunhofer Fourier optics with mercury and laser plane transmission grating spectroscopy in PHY 402.',
    outcome: 'PHY 401 / 402 · Real-time WebGL fragment shader',
  },
  {
    id: 'spectral-polarography',
    num: '04',
    code: 'CHM 302 · 402',
    discipline: 'Chemistry',
    title: 'Spectrophotometry & Polarography',
    subtitle: 'Fe(III) complex stability, flame photometry (Na/K/Li/Ca), polarography & COD/BOD',
    year: 'Sem III–IV',
    visual: 'polarogram',
    equation: 'A = εcl  ·  E = E½ + (RT/nF) ln[(I_d − I)/I]',
    latex: String.raw`A = \varepsilon c l \qquad E = E_{1/2} + \frac{RT}{nF}\ln\!\left(\frac{I_d - I}{I}\right)`,
    summary:
      'Quantitative instrumental chemistry combining UV–Vis spectrophotometric stability constants (Fe(III)–salicylic acid), flame photometry (standard addition & internal standard), and polarographic analysis of Lead Oxalate complexes.',
    detail:
      'Also spans CHM 302/402 photometric Bi–Cu EDTA titration (745 nm), conductometric titrations, ion-exchange resin capacity (Co/Ni), ore/alloy gravimetry, and environmental COD/BOD water testing.',
    outcome: 'CHM 302 / 402 · Instrumental analysis & electrochemistry',
  },
  {
    id: 'dna-electrophoresis',
    num: '05',
    code: 'BIO 202 · 302 · 402',
    discipline: 'Biology',
    title: 'DNA Gel & Confocal Imaging',
    subtitle: 'Agarose electrophoresis, confocal fluorescence, antibiotic zones & ABO allele statistics',
    year: 'Sem II–IV',
    visual: 'gel',
    equation: 'μ = v / E  ·  (p + q + r)² = 1',
    latex: String.raw`\mu = \frac{v}{E} \qquad (p + q + r)^2 = 1`,
    summary:
      'Molecular and quantitative biology workflows covering DNA isolation & gel electrophoresis, confocal/fluorescence microscopy at the BU Central Instrumentation Facility, and in-silico DNA–protein visualization.',
    detail:
      'Extends into BIO 302 microbial growth curves, enzyme kinetics, and antibiotic sensitivity (zone of inhibition), plus BIO 402 ecological quadrat/transect sampling, mesocosms, human karyotypes, and three-allele ABO allele-frequency estimation (p + q + r = 1).',
    outcome: 'BIO 202 / 302 / 402 · Molecular imaging, microbiology & genetics',
  },
  {
    id: 'fourier-pde',
    num: '06',
    code: 'MTH 301 · 401',
    discipline: 'Maths',
    title: 'Fourier PDEs & Statistics',
    subtitle: 'Harmonic series synthesis, Gauss/Stokes theorems, Markov chains & ANOVA',
    year: 'Sem III–IV',
    visual: 'fourier',
    equation: 'f(x) = a₀/2 + Σ [aₙ cos(nx) + bₙ sin(nx)]  (n ≥ 1)',
    latex: String.raw`f(x) = \frac{a_0}{2} + \sum_{n=1}^{\infty}\left[a_n\cos(nx) + b_n\sin(nx)\right]`,
    summary:
      'Live harmonic synthesis reconstructing discontinuous waveforms via rotating Fourier epicycles, bridging abstract vector spaces to wave, heat, and Laplace PDEs.',
    detail:
      'Anchors MTH 301 (eigenvalues, Cayley–Hamilton, Gram–Schmidt, divergence & curl) and MTH 401 (limiting Markov chains, MLE estimation, hypothesis testing, regression & χ² goodness-of-fit).',
    outcome: 'MTH 301 / 401 · Harmonic analysis & statistical inference',
  },
];

export const BLENDED_FOUNDATION = [
  {
    code: 'IDC 201–301',
    discipline: 'Projects',
    title: 'Scientific Computation & Modeling (Sem III Project)',
    detail: 'Course project work (IDC 301), distinct from lab practicals: PDE-constrained PINN vaccine cold-chain potency prediction with ESP32 & waterproof temperature probes.',
  },
  {
    code: 'PHY 101–402',
    discipline: 'Physics',
    title: 'Classical, Quantum, Relativity & Optics',
    detail: 'Michelson interferometer, electron e/m, photoelectric effect, electron diffraction, Anderson’s bridge, LCR circuits & Fourier optics.',
  },
  {
    code: 'CHM 101–402',
    discipline: 'Chemistry',
    title: 'Analytical, Physical, Synthesis & Spectroscopy',
    detail: 'Spectrophotometry, flame photometry (Na/K/Li/Ca), polarography, conductometry, ion-exchange chromatography, NMR/IR/Raman & COD/BOD.',
  },
  {
    code: 'BIO 101–402',
    discipline: 'Biology',
    title: 'Cell Biology, Molecular & Ecology',
    detail: 'DNA gel electrophoresis, confocal/fluorescence microscopy (BU CIF), in-silico protein docking, bacterial growth curves, karyotypes & mesocosms.',
  },
  {
    code: 'MTH 101–401',
    discipline: 'Mathematics',
    title: 'Linear Algebra, Vector Calculus, PDEs & Stats',
    detail: 'Eigenvalues, Gauss/Stokes theorems, Fourier transforms, wave/heat/Laplace PDEs, Markov chains, ANOVA, regression & χ² tests.',
  },
  {
    code: 'BU × UoM',
    discipline: 'Programme',
    title: 'Bharathiar University × Univ. of Melbourne',
    detail: 'Joint three-year CBCS degree (186 credits): four sciences in Years 1–2, specializing in Physics in Year 3.',
  },
];

export const YEAR_THREE_PHYSICS = [
  { code: 'PHY 501', title: 'Classical Mechanics', detail: 'Central force orbits, fluid mechanics, Lagrangian & Hamiltonian formulations.' },
  { code: 'PHY 502', title: 'Quantum Mechanics', detail: 'Schrödinger equation in 1D/3D, tunneling, spherical harmonics & hydrogen atom.' },
  { code: 'PHY 503', title: 'Solid State Physics', detail: 'Crystal lattices, Bragg XRD, band theory, magnetism & superconductivity.' },
  { code: 'PHY 504', title: 'Electrodynamics', detail: 'Maxwell equations, Fresnel reflection, waveguides, dispersion & Rayleigh scattering.' },
  { code: 'PHY 505 / 506', title: 'Astrophysics & Nanotech', detail: 'Stellar spectra, H–R diagram, dark matter, quantum dots, SEM/TEM/AFM.' },
  { code: 'PHY 601–604', title: 'Stat Mech, Subatomic, Lasers & Electronics', detail: 'Bose–Einstein & Fermi–Dirac, nuclear physics, Raman/FTIR, op-amps & digital logic.' },
  { code: 'PHY 605 / 606', title: 'Renewable Energy & Biophysics', detail: 'Solar/piezoelectric harvesting, thermodynamics of living systems & biomolecular dynamics.' },
  { code: 'PHY 509 / 609', title: 'Research Project & Thesis', detail: 'Experimental + theoretical investigation culminating in a final-year dissertation.' },
];
