export type Registro = {
  id: string;
  nome: string;
  dataChegada: string; // YYYY-MM-DD
  pessoas: number; // inteiro >= 1
};

export type EntradaRegistro = {
  nome: string;
  dataChegada: string;
  pessoas: number;
};
