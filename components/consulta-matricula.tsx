import { createElement, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { CabecalhoUsuario } from '@/components/cabecalho-usuario';
import { DateField } from '@/components/date-field';
import { colors, radius } from '@/constants/theme';
import { getSafeMessage } from '@/services/api';
import {
  buscarTitularPorMatricula,
  enviarAtestado,
  enviarJustificativa,
  fetchInscritosPorMatricula,
  fetchModalidadesDaConsulta,
} from '@/services/matricula-service';
import type { InscricaoModalidade, Inscrito, Titular } from '@/types/matricula';
import { dataNascimentoValida, maskDataNascimento } from '@/utils/data-nascimento';

type Painel = 'detalhe' | 'atestado' | 'justificativa';

type ArquivoAtestado = {
  nome: string;
  conteudo: string;
};

function hoje(): string {
  const data = new Date();
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${data.getFullYear()}-${mes}-${dia}`;
}

function dataParaTimestamp(valor: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
  if (!match) {
    return null;
  }

  const ano = Number(match[1]);
  const mes = Number(match[2]);
  const dia = Number(match[3]);
  const data = new Date(ano, mes - 1, dia);
  if (data.getFullYear() !== ano || data.getMonth() !== mes - 1 || data.getDate() !== dia) {
    return null;
  }

  return data.getTime();
}

function modalidadesEmQueEsta(lista: InscricaoModalidade[]): string[] {
  return lista
    .filter((item) => item.gerado && !item.excluir && !item.listaEspera)
    .map((item) => item.esporte || item.turma)
    .filter((nome) => nome.trim().length > 0);
}

function lerArquivo(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function ConsultaMatricula({
  eventosId,
  logoUrl,
  matriculaInicial,
  socioAtletaInicial = false,
  ocultarEnvios = false,
  onHome,
  onFechar,
}: {
  eventosId: number;
  logoUrl: string;
  matriculaInicial?: string;
  socioAtletaInicial?: boolean;
  ocultarEnvios?: boolean;
  onHome: () => void;
  onFechar: () => void;
}) {
  const arquivoRef = useRef<HTMLInputElement | null>(null);
  const [cota, setCota] = useState('');
  const [buscando, setBuscando] = useState(false);
  const [titular, setTitular] = useState<Titular | null>(null);
  const [inscritos, setInscritos] = useState<Inscrito[]>([]);
  const [consultado, setConsultado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const [inscrito, setInscrito] = useState<Inscrito | null>(null);
  const [modalidades, setModalidades] = useState<InscricaoModalidade[]>([]);
  const [carregandoModalidades, setCarregandoModalidades] = useState(false);
  const [painel, setPainel] = useState<Painel>('detalhe');
  const [aviso, setAviso] = useState<string | null>(null);

  const [arquivo, setArquivo] = useState<ArquivoAtestado | null>(null);
  const [justificativa, setJustificativa] = useState('');
  const [dataInicial, setDataInicial] = useState(hoje);
  const [dataFinal, setDataFinal] = useState(hoje);
  const [enviando, setEnviando] = useState(false);
  const podeEnviar = !carregandoModalidades && modalidadesEmQueEsta(modalidades).length > 0;

  async function consultar(matriculaInformada?: string, socioAtleta = false) {
    const matricula = (matriculaInformada ?? cota).trim();
    if (!matricula) {
      setErro('Informe o número da cota.');
      return;
    }

    setBuscando(true);
    setErro(null);
    setConsultado(false);
    setTitular(null);
    setInscritos([]);

    try {
      const encontrado = await buscarTitularPorMatricula({
        eventosId,
        matricula,
        socioAtleta,
      });

      if (!encontrado) {
        setErro('Cota não encontrada.');
        setConsultado(true);
        return;
      }

      const lista = await fetchInscritosPorMatricula({ eventosId, matricula });
      setTitular(encontrado);
      setInscritos(lista);
      setConsultado(true);
    } catch (caught) {
      setErro(getSafeMessage(caught));
    } finally {
      setBuscando(false);
    }
  }

  const consultaInicial = useRef(false);

  useEffect(() => {
    const matricula = matriculaInicial?.trim();
    if (!matricula || consultaInicial.current) {
      return;
    }

    consultaInicial.current = true;
    setCota(matricula);
    void consultar(matricula, socioAtletaInicial);
  }, [matriculaInicial, socioAtletaInicial]);

  async function abrirInscrito(item: Inscrito) {
    setInscrito(item);
    setPainel('detalhe');
    setAviso(null);
    setErro(null);
    setArquivo(null);
    setJustificativa('');
    setDataInicial(hoje());
    setDataFinal(hoje());
    setCarregandoModalidades(true);
    setModalidades([]);

    try {
      const lista = await fetchModalidadesDaConsulta({
        eventosId,
        inscritosId: item.id,
      });
      setModalidades(lista);
    } catch (caught) {
      setErro(getSafeMessage(caught));
    } finally {
      setCarregandoModalidades(false);
    }
  }

  function fecharInscrito() {
    setInscrito(null);
    setModalidades([]);
    setPainel('detalhe');
    setArquivo(null);
    setAviso(null);
  }

  async function aoEscolherArquivo(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';

    if (!file) {
      return;
    }

    if (!file.type.startsWith('image/')) {
      setErro('Anexe uma imagem do atestado.');
      return;
    }

    try {
      const conteudo = await lerArquivo(file);
      setArquivo({ nome: file.name, conteudo });
      setErro(null);
    } catch {
      setErro('Não foi possível ler a imagem.');
    }
  }

  async function confirmarAtestado() {
    if (!inscrito || !arquivo || enviando) {
      return;
    }

    const nomes = modalidadesEmQueEsta(modalidades);
    if (nomes.length === 0) {
      setErro('Este inscrito não está em nenhuma modalidade.');
      return;
    }

    setEnviando(true);
    setErro(null);

    try {
      await enviarAtestado({
        eventosId,
        inscritosId: inscrito.id,
        modalidades: nomes,
        atestado: arquivo.conteudo,
      });
      setArquivo(null);
      setPainel('detalhe');
      setAviso('Atestado enviado.');
    } catch (caught) {
      setErro(getSafeMessage(caught));
    } finally {
      setEnviando(false);
    }
  }

  async function confirmarJustificativa() {
    if (!inscrito || enviando) {
      return;
    }

    const inicio = dataParaTimestamp(dataInicial);
    const fim = dataParaTimestamp(dataFinal);
    if (!justificativa.trim() || inicio == null || fim == null) {
      return;
    }

    const nomes = modalidadesEmQueEsta(modalidades);
    if (nomes.length === 0) {
      setErro('Este inscrito não está em nenhuma modalidade.');
      return;
    }

    setEnviando(true);
    setErro(null);

    try {
      await enviarJustificativa({
        eventosId,
        inscritosId: inscrito.id,
        modalidades: nomes,
        justificativa,
        dataInicial: inicio,
        dataFinal: fim,
      });
      setJustificativa('');
      setPainel('detalhe');
      setAviso('Justificativa enviada.');
    } catch (caught) {
      setErro(getSafeMessage(caught));
    } finally {
      setEnviando(false);
    }
  }

  const podeEnviarJustificativa =
    justificativa.trim().length > 0 &&
    dataParaTimestamp(dataInicial) != null &&
    dataParaTimestamp(dataFinal) != null;

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Pressable accessibilityRole="link" accessibilityLabel="Ir para a página inicial" onPress={onHome}>
          {logoUrl ? <Image source={{ uri: logoUrl }} style={styles.logo} resizeMode="contain" /> : <View style={styles.logo} />}
        </Pressable>
        <View style={styles.headerActions}>
          <CabecalhoUsuario empurrar={false} onVoltar={onFechar} />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.titularCard}>
          <Text style={styles.cardTitle}>Dados do titular</Text>
          <Text style={styles.fieldLabel}>Número da cota</Text>
          <TextInput
            accessibilityLabel="Número da cota"
            value={cota}
            onChangeText={setCota}
            onSubmitEditing={() => void consultar()}
            keyboardType="number-pad"
            placeholder="00000"
            placeholderTextColor={colors.placeholder}
            style={styles.input}
          />

          {titular ? (
            <>
              <Text style={styles.fieldLabel}>Nome completo</Text>
              <Text style={styles.fieldValue}>{titular.titular}</Text>
              <Text style={styles.fieldLabel}>Telefone</Text>
              <Text style={styles.fieldValue}>{titular.telefone}</Text>
            </>
          ) : null}

          <View style={styles.cardActions}>
            {!titular ? (
              <View style={styles.acoes}>
                <Pressable
                  accessibilityRole="button"
                  style={({ hovered, pressed }) => [
                    styles.primaryButton,
                    styles.acao,
                    (hovered || pressed) && !buscando && styles.primaryHover,
                    buscando && styles.disabled,
                  ]}
                  disabled={buscando}
                  onPress={() => void consultar()}
                >
                  <Text style={styles.primaryText}>{buscando ? 'Consultando...' : 'Consultar'}</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={onFechar}
                  style={({ hovered, pressed }) => [styles.fechar, (hovered || pressed) && styles.fecharHover]}
                >
                  <Text style={styles.fecharTexto}>Fechar</Text>
                </Pressable>
              </View>
            ) : (
              <Pressable
                accessibilityRole="button"
                style={({ hovered, pressed }) => [styles.outlineButton, (hovered || pressed) && styles.outlineHover]}
                onPress={onFechar}
              >
                <Text style={styles.outlineText}>Fechar</Text>
              </Pressable>
            )}
          </View>
        </View>

        {erro && !inscrito ? <Text style={styles.erro}>{erro}</Text> : null}
        {consultado && !titular && !erro ? <Text style={styles.erro}>Cota não encontrada.</Text> : null}

        {titular ? (
          <View style={styles.inscritosCard}>
            <Text style={styles.inscritosTitulo}>Inscritos</Text>
            {inscritos.length === 0 ? <Text style={styles.vazio}>Nenhum inscrito nesta cota.</Text> : null}
            {inscritos.map((item) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                style={({ hovered, pressed }) => [
                  styles.inscritoRow,
                  (hovered || pressed) && styles.inscritoHover,
                ]}
                onPress={() => void abrirInscrito(item)}
              >
                <Text style={styles.inscritoText}>{item.matriculado}</Text>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </ScrollView>

      <Modal visible={inscrito != null} transparent animationType="fade" onRequestClose={fecharInscrito}>
        <View style={styles.backdrop}>
          <View style={styles.modalCard}>
            {painel === 'detalhe' ? (
              <ScrollView contentContainerStyle={styles.modalContent}>
                <Text style={styles.modalNome}>{inscrito?.matriculado}</Text>
                {carregandoModalidades ? <ActivityIndicator color={colors.primary} /> : null}
                {!carregandoModalidades && modalidades.length === 0 && !erro ? (
                  <Text style={styles.vazio}>Nenhuma modalidade cadastrada.</Text>
                ) : null}
                {modalidades.map((item) => {
                  if (item.listaEspera && !item.excluir) {
                    return (
                      <View key={item.id} style={styles.turmaEspera}>
                        <Text style={styles.esperaTexto}>{item.esporte}</Text>
                        <Text style={styles.esperaDetalhe}>{item.turma}</Text>
                        <Text style={styles.listaEspera}>Lista de espera</Text>
                      </View>
                    );
                  }

                  if (item.gerado) {
                    return (
                      <View
                        key={item.id}
                        style={[styles.turmaBloco, item.excluir ? styles.turmaExcluida : styles.turmaAtiva]}
                      >
                        <Text style={styles.turmaEsporte}>{item.esporte}</Text>
                        <Text style={styles.turmaTexto}>{item.turma}</Text>
                      </View>
                    );
                  }

                  return (
                    <View key={item.id} style={styles.turmaPendente}>
                      <Text style={styles.turmaEsporte}>{item.esporte}</Text>
                      <Text style={styles.turmaTexto}>{item.turma}</Text>
                      <Text style={styles.aguardando}>Aguardando aprovação</Text>
                    </View>
                  );
                })}
                {aviso ? <Text style={styles.aviso}>{aviso}</Text> : null}
                {erro ? <Text style={styles.erro}>{erro}</Text> : null}
                {podeEnviar && !ocultarEnvios ? (
                  <>
                    <Pressable
                      accessibilityRole="button"
                      style={styles.acaoAzul}
                      onPress={() => {
                        setErro(null);
                        setPainel('atestado');
                      }}
                    >
                      <Text style={styles.acaoAzulText}>Enviar Atestado</Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      style={styles.acaoAzul}
                      onPress={() => {
                        setErro(null);
                        setPainel('justificativa');
                      }}
                    >
                      <Text style={styles.acaoAzulText}>Enviar Justificativa</Text>
                    </Pressable>
                  </>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  style={({ hovered, pressed }) => [styles.outlineButton, (hovered || pressed) && styles.outlineHover]}
                  onPress={fecharInscrito}
                >
                  <Text style={styles.outlineText}>Fechar</Text>
                </Pressable>
              </ScrollView>
            ) : null}

            {painel === 'atestado' ? (
              <View style={styles.modalContent}>
                <Text style={styles.modalTitulo}>Enviar Atestado</Text>
                <Text style={styles.modalNome}>{inscrito?.matriculado}</Text>
                <Pressable style={styles.anexo} onPress={() => arquivoRef.current?.click()}>
                  <Text style={styles.anexoText}>
                    {arquivo ? arquivo.nome : 'Clique para anexar o atestado'}
                  </Text>
                </Pressable>
                {createElement('input', {
                  type: 'file',
                  accept: 'image/*',
                  ref: (node: HTMLInputElement | null) => {
                    arquivoRef.current = node;
                  },
                  onChange: (event: Event) => void aoEscolherArquivo(event),
                  style: { display: 'none' },
                })}
                {erro ? <Text style={styles.erro}>{erro}</Text> : null}
                <View style={styles.modalAcoes}>
                  <Pressable
                    accessibilityRole="button"
                    style={({ hovered, pressed }) => [styles.outlineButton, (hovered || pressed) && styles.outlineHover]}
                    onPress={() => {
                      setArquivo(null);
                      setErro(null);
                      setPainel('detalhe');
                    }}
                  >
                    <Text style={styles.outlineText}>Cancelar</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    disabled={!arquivo || enviando}
                    style={[styles.enviar, (!arquivo || enviando) && styles.enviarOff]}
                    onPress={() => void confirmarAtestado()}
                  >
                    <Text style={styles.enviarText}>{enviando ? 'Enviando...' : 'Enviar'}</Text>
                  </Pressable>
                </View>
              </View>
            ) : null}

            {painel === 'justificativa' ? (
              <View style={styles.modalContent}>
                <Text style={styles.atencao}>ATENÇÃO</Text>
                <Text style={styles.avisoJustificativa}>
                  As justificativas de faltas só são aceitas para as modalidades de artes marciais
                </Text>
                <Text style={styles.modalNome}>{inscrito?.matriculado}</Text>
                <TextInput
                  value={justificativa}
                  onChangeText={setJustificativa}
                  placeholder="Escreva a justificativa"
                  placeholderTextColor={colors.placeholder}
                  multiline
                  style={styles.justificativaInput}
                />
                <View style={styles.datas}>
                  <DateField label="Data inicial" value={dataInicial} onChange={setDataInicial} largura={132} />
                  <Text style={styles.dataAte}>a</Text>
                  <DateField label="Data final" value={dataFinal} onChange={setDataFinal} largura={132} />
                </View>
                {erro ? <Text style={styles.erro}>{erro}</Text> : null}
                <View style={styles.modalAcoes}>
                  <Pressable
                    accessibilityRole="button"
                    style={({ hovered, pressed }) => [styles.outlineButton, (hovered || pressed) && styles.outlineHover]}
                    onPress={() => {
                      setErro(null);
                      setPainel('detalhe');
                    }}
                  >
                    <Text style={styles.outlineText}>Cancelar</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    disabled={!podeEnviarJustificativa || enviando}
                    style={[styles.enviar, (!podeEnviarJustificativa || enviando) && styles.enviarOff]}
                    onPress={() => void confirmarJustificativa()}
                  >
                    <Text style={styles.enviarText}>{enviando ? 'Enviando...' : 'Enviar'}</Text>
                  </Pressable>
                </View>
              </View>
            ) : null}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.page,
  },
  header: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 2,
    borderBottomColor: '#E89520',
    paddingHorizontal: 8,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 8,
  },
  logo: {
    width: 44,
    height: 44,
  },
  page: {
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 24,
    gap: 16,
  },
  titularCard: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 8,
  },
  cardTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
  },
  fieldLabel: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
    marginTop: 4,
  },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.text,
  },
  fieldValue: {
    backgroundColor: colors.page,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.text,
  },
  cardActions: {
    alignItems: 'stretch',
    marginTop: 8,
  },
  acoes: {
    flexDirection: 'row',
    gap: 10,
  },
  acao: {
    flex: 1,
  },
  fechar: {
    flex: 1,
    backgroundColor: '#111827',
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  fecharHover: {
    opacity: 0.85,
  },
  fecharTexto: {
    color: colors.surface,
    fontSize: 16,
    fontWeight: '700',
  },
  primaryButton: {
    backgroundColor: colors.primary,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryHover: {
    backgroundColor: colors.primaryHover,
    borderColor: colors.primaryHover,
  },
  primaryText: {
    color: colors.surface,
    fontSize: 16,
    fontWeight: '700',
  },
  outlineButton: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 18,
    paddingVertical: 12,
    alignItems: 'center',
  },
  outlineHover: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  outlineText: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.5,
  },
  erro: {
    color: colors.dangerText,
    fontSize: 15,
    textAlign: 'center',
  },
  aviso: {
    color: colors.successText,
    fontSize: 15,
    textAlign: 'center',
  },
  inscritosCard: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 8,
    gap: 4,
  },
  inscritosTitulo: {
    textAlign: 'left',
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
    paddingHorizontal: 8,
    paddingTop: 8,
  },
  vazio: {
    textAlign: 'center',
    color: colors.textMuted,
    padding: 12,
  },
  inscritoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: radius.md,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  inscritoHover: {
    backgroundColor: colors.primarySoft,
  },
  inscritoText: {
    flex: 1,
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
  },
  chevron: {
    color: colors.textMuted,
    fontSize: 22,
    lineHeight: 22,
  },
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '90%',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modalContent: {
    padding: 18,
    gap: 12,
  },
  modalTitulo: {
    textAlign: 'center',
    fontSize: 22,
    fontWeight: '800',
    color: colors.text,
  },
  modalNome: {
    textAlign: 'center',
    fontSize: 20,
    fontWeight: '800',
    color: colors.text,
  },
  turmaBloco: {
    borderRadius: 4,
    paddingHorizontal: 10,
    paddingVertical: 8,
    alignItems: 'center',
    gap: 2,
  },
  turmaAtiva: {
    backgroundColor: colors.successBg,
  },
  turmaExcluida: {
    backgroundColor: colors.dangerBg,
  },
  turmaPendente: {
    alignItems: 'center',
    gap: 2,
    borderRadius: radius.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  turmaEsporte: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
    textAlign: 'center',
  },
  turmaTexto: {
    fontSize: 14,
    color: colors.textMuted,
    textAlign: 'center',
  },
  aguardando: {
    marginTop: 4,
    color: colors.primary,
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
  },
  turmaEspera: {
    alignItems: 'center',
    gap: 2,
    backgroundColor: colors.waitBg,
    borderRadius: radius.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  esperaTexto: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.waitText,
    textAlign: 'center',
  },
  esperaDetalhe: {
    fontSize: 14,
    color: colors.waitText,
    textAlign: 'center',
  },
  listaEspera: {
    marginTop: 4,
    color: colors.waitText,
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
  },
  acaoAzul: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  acaoAzulText: {
    color: colors.surface,
    fontSize: 16,
    fontWeight: '700',
  },
  anexo: {
    minHeight: 160,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.page,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  anexoText: {
    color: colors.textMuted,
    fontSize: 15,
    textAlign: 'center',
  },
  modalAcoes: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
  },
  enviar: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  enviarOff: {
    opacity: 0.5,
  },
  enviarText: {
    color: colors.surface,
    fontSize: 16,
    fontWeight: '700',
  },
  atencao: {
    color: colors.waitText,
    backgroundColor: colors.waitBg,
    borderRadius: radius.sm,
    overflow: 'hidden',
    paddingVertical: 8,
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: 1,
  },
  avisoJustificativa: {
    color: colors.waitText,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  justificativaInput: {
    minHeight: 72,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    padding: 10,
    fontSize: 15,
    color: colors.text,
    textAlignVertical: 'top',
  },
  datas: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  dataInput: {
    width: 110,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: 8,
    paddingVertical: 8,
    textAlign: 'center',
    fontSize: 16,
    color: colors.text,
  },
  dataAte: {
    fontSize: 16,
    color: colors.text,
  },
});
