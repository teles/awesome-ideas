CREATE TABLE votos (
  ideia TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('usaria', 'faria')),
  visitante TEXT NOT NULL,
  criado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (ideia, tipo, visitante)
) WITHOUT ROWID;
