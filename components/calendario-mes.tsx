import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  dentroDoIntervalo,
  gradeDoMes,
  mesmoDia,
  nomeMes,
  normalizarDia,
  ROTULOS_SEMANA,
  somarMes,
} from '@/utils/calendario';

const CORES = {
  texto: '#111111',
  suave: '#8A8F99',
  apagado: '#C5C9D1',
  azul: '#007AFF',
  vermelho: '#E53935',
  branco: '#FFFFFF',
};

const LARGURA = 322;
const CELULA = LARGURA / 7;

type CalendarioMesProps = {
  valor: Date | null;
  minimo?: Date;
  maximo?: Date;
  onChange: (data: Date) => void;
  onLimpar?: () => void;
  onFechar?: () => void;
};

function MarcadorHoje() {
  return <View style={styles.marcaHoje} />;
}

function IconeRodape({ tipo }: { tipo: 'hoje' | 'limpar' | 'fechar' }) {
  if (tipo === 'hoje') {
    return (
      <View style={styles.icone}>
        <View style={styles.iconeHoje} />
      </View>
    );
  }

  if (tipo === 'limpar') {
    return (
      <View style={styles.icone}>
        <View style={styles.iconeLimpar} />
      </View>
    );
  }

  return (
    <View style={styles.icone}>
      <Text style={styles.iconeFechar}>×</Text>
    </View>
  );
}

export function CalendarioMes({ valor, minimo, maximo, onChange, onLimpar, onFechar }: CalendarioMesProps) {
  const inicial = valor ?? minimo ?? maximo ?? new Date();
  const [ano, setAno] = useState(inicial.getFullYear());
  const [mes, setMes] = useState(inicial.getMonth());

  useEffect(() => {
    const base = valor ?? minimo ?? maximo ?? new Date();
    setAno(base.getFullYear());
    setMes(base.getMonth());
  }, [maximo, minimo, valor]);

  const celulas = useMemo(() => gradeDoMes(ano, mes), [ano, mes]);
  const hoje = useMemo(() => normalizarDia(new Date()), []);

  function escolher(data: Date) {
    if (!dentroDoIntervalo(data, minimo, maximo)) {
      return;
    }
    onChange(normalizarDia(data));
  }

  function irParaHoje() {
    if (!dentroDoIntervalo(hoje, minimo, maximo)) {
      return;
    }
    setAno(hoje.getFullYear());
    setMes(hoje.getMonth());
    onChange(hoje);
  }

  return (
    <View style={styles.caixa}>
      <View style={styles.cabecalho}>
        <Pressable accessibilityRole="button" accessibilityLabel="Mês anterior" style={styles.nav} onPress={() => {
          const proximo = somarMes(ano, mes, -1);
          setAno(proximo.ano);
          setMes(proximo.mes);
        }}>
          <Text style={styles.seta}>◀</Text>
        </Pressable>
        <View style={styles.titulo}>
          <Text style={styles.mes}>{nomeMes(mes)}</Text>
          <Text style={styles.ano}>{ano}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Próximo mês" style={styles.nav} onPress={() => {
          const proximo = somarMes(ano, mes, 1);
          setAno(proximo.ano);
          setMes(proximo.mes);
        }}>
          <Text style={styles.seta}>▶</Text>
        </Pressable>
      </View>

      <View style={styles.semana}>
        {ROTULOS_SEMANA.map((rotulo) => (
          <Text key={rotulo} style={styles.diaSemana}>
            {rotulo}
          </Text>
        ))}
      </View>

      <View style={styles.grade}>
        {celulas.map((celula) => {
          const selecionado = valor != null && mesmoDia(celula.data, valor);
          const disponivel = dentroDoIntervalo(celula.data, minimo, maximo);
          const marcaHoje = mesmoDia(celula.data, hoje) && !selecionado;

          return (
            <Pressable
              key={celula.data.getTime()}
              accessibilityRole="button"
              accessibilityState={{ selected: selecionado, disabled: !disponivel }}
              disabled={!disponivel}
              style={styles.dia}
              onPress={() => escolher(celula.data)}
            >
              <View style={[styles.diaMiolo, selecionado && styles.diaSelecionado, !disponivel && styles.diaIndisponivel]}>
                {marcaHoje ? <MarcadorHoje /> : null}
                <Text
                  style={[
                    styles.diaTexto,
                    !celula.noMes && styles.diaFora,
                    selecionado && styles.diaTextoSelecionado,
                    !disponivel && styles.diaTextoIndisponivel,
                  ]}
                >
                  {celula.data.getDate()}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.rodape}>
        <Pressable accessibilityRole="button" style={styles.acao} onPress={irParaHoje}>
          <IconeRodape tipo="hoje" />
          <Text style={styles.acaoTexto}>hoje</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={styles.acao} onPress={onLimpar}>
          <IconeRodape tipo="limpar" />
          <Text style={styles.acaoTexto}>limpar</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={styles.acao} onPress={onFechar}>
          <IconeRodape tipo="fechar" />
          <Text style={styles.acaoTexto}>fechar</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  caixa: {
    width: LARGURA,
    backgroundColor: CORES.branco,
    paddingTop: 10,
    paddingBottom: 8,
  },
  cabecalho: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    marginBottom: 10,
  },
  nav: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seta: {
    fontSize: 14,
    color: CORES.texto,
  },
  titulo: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  mes: {
    fontSize: 22,
    fontWeight: '700',
    color: CORES.texto,
  },
  ano: {
    fontSize: 18,
    fontStyle: 'italic',
    color: CORES.suave,
  },
  semana: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  diaSemana: {
    width: CELULA,
    textAlign: 'center',
    fontSize: 12,
    color: CORES.suave,
  },
  grade: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dia: {
    width: CELULA,
    height: CELULA,
    alignItems: 'center',
    justifyContent: 'center',
  },
  diaMiolo: {
    width: CELULA - 6,
    height: CELULA - 6,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  diaSelecionado: {
    backgroundColor: CORES.azul,
  },
  diaIndisponivel: {
    opacity: 0.45,
  },
  diaTexto: {
    fontSize: 16,
    color: CORES.texto,
  },
  diaFora: {
    color: CORES.apagado,
  },
  diaTextoSelecionado: {
    color: CORES.branco,
    fontWeight: '700',
  },
  diaTextoIndisponivel: {
    color: CORES.apagado,
  },
  marcaHoje: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 0,
    height: 0,
    borderTopWidth: 7,
    borderLeftWidth: 7,
    borderTopColor: CORES.azul,
    borderLeftColor: 'transparent',
  },
  rodape: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingTop: 10,
  },
  acao: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  acaoTexto: {
    fontSize: 16,
    fontWeight: '700',
    color: CORES.texto,
  },
  icone: {
    width: 14,
    height: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconeHoje: {
    width: 0,
    height: 0,
    borderTopWidth: 8,
    borderLeftWidth: 8,
    borderTopColor: CORES.azul,
    borderLeftColor: 'transparent',
  },
  iconeLimpar: {
    width: 10,
    height: 2,
    backgroundColor: CORES.vermelho,
  },
  iconeFechar: {
    fontSize: 18,
    lineHeight: 14,
    color: CORES.suave,
    fontWeight: '700',
  },
});
