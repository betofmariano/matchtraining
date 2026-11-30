import { createElement, useEffect, useMemo, useState, type CSSProperties } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { colors, radius } from '@/constants/theme';
import { getSafeMessage } from '@/services/api';
import { fetchEsportes } from '@/services/matricula-service';
import { adicionarGestorNoEvento, fetchUsuarios } from '@/services/usuarios';
import type { Esporte } from '@/types/matricula';
import type { UsuarioCadastro } from '@/types/user';

type AdicionarGestorModalProps = {
  visible: boolean;
  eventosId: number;
  onClose: () => void;
  onAdded: (mensagem: string) => void;
};

export function AdicionarGestorModal({ visible, eventosId, onClose, onAdded }: AdicionarGestorModalProps) {
  const [usuarios, setUsuarios] = useState<UsuarioCadastro[]>([]);
  const [esportes, setEsportes] = useState<Esporte[]>([]);
  const [busca, setBusca] = useState('');
  const [usuarioId, setUsuarioId] = useState('');
  const [esportesIds, setEsportesIds] = useState<number[]>([]);
  const [escolhendoEsportes, setEscolhendoEsportes] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) {
      return;
    }

    setBusca('');
    setUsuarioId('');
    setEsportesIds([]);
    setEscolhendoEsportes(false);
    setErro(null);

    let ativo = true;
    setCarregando(true);

    Promise.all([fetchUsuarios(), fetchEsportes(eventosId)])
      .then(([listaUsuarios, listaEsportes]) => {
        if (!ativo) {
          return;
        }

        setUsuarios(listaUsuarios);
        setEsportes(listaEsportes);
      })
      .catch((caught) => {
        if (ativo) {
          setErro(getSafeMessage(caught));
        }
      })
      .finally(() => {
        if (ativo) {
          setCarregando(false);
        }
      });

    return () => {
      ativo = false;
    };
  }, [eventosId, visible]);

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase('pt-BR');

    if (!termo) {
      return usuarios;
    }

    return usuarios.filter((item) => item.nome.toLocaleLowerCase('pt-BR').includes(termo));
  }, [busca, usuarios]);

  const nomesEscolhidos = esportes
    .filter((item) => esportesIds.includes(item.id))
    .map((item) => item.esporte);

  function alternarEsporte(id: number) {
    setEsportesIds((atual) => (atual.includes(id) ? atual.filter((item) => item !== id) : [...atual, id]));
  }

  async function adicionar() {
    if (enviando) {
      return;
    }

    const usuario = usuarios.find((item) => String(item.id) === usuarioId);

    if (!usuario) {
      setErro('Escolha o gestor.');
      return;
    }

    setEnviando(true);
    setErro(null);

    try {
      const comEsportes = esportesIds.length > 0;
      await adicionarGestorNoEvento({
        eventosId,
        usersId: usuario.id,
        esportesIds,
      });
      onAdded(
        comEsportes
          ? `${usuario.nome} foi adicionado como gestor das modalidades escolhidas.`
          : `${usuario.nome} foi adicionado como gestor.`,
      );
    } catch (caught) {
      setErro(getSafeMessage(caught));
    } finally {
      setEnviando(false);
    }
  }

  const selectStyle: CSSProperties = {
    width: '100%',
    boxSizing: 'border-box',
    backgroundColor: colors.surface,
    border: `1px solid ${colors.border}`,
    borderRadius: radius.md,
    minHeight: 44,
    padding: '10px 12px',
    fontSize: 16,
    color: colors.text,
    fontFamily: 'inherit',
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={styles.fundo} onPress={onClose} accessibilityLabel="Fechar" />
        <View style={styles.card}>
          <Text style={styles.title}>Criação de Gestor</Text>

          {carregando ? <ActivityIndicator color={colors.primary} /> : null}

          <TextInput
            value={busca}
            onChangeText={setBusca}
            placeholder="Procurar nome"
            placeholderTextColor={colors.placeholder}
            style={styles.input}
          />

          {createElement(
            'select',
            {
              value: usuarioId,
              'aria-label': 'Escolha o Gestor',
              onChange: (event: Event) => {
                const target = event.target as HTMLSelectElement | null;
                setUsuarioId(target?.value ?? '');
                setErro(null);
              },
              style: selectStyle,
            },
            createElement('option', { value: '' }, 'Escolha o Gestor'),
            ...filtrados.map((item) => createElement('option', { key: item.id, value: String(item.id) }, item.nome || `Usuário ${item.id}`)),
          )}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Escolha os esportes"
            style={styles.esportes}
            onPress={() => setEscolhendoEsportes((aberto) => !aberto)}
          >
            <Text style={nomesEscolhidos.length ? styles.esportesTexto : styles.placeholder}>
              {nomesEscolhidos.length ? nomesEscolhidos.join(', ') : 'Escolha os esportes'}
            </Text>
          </Pressable>

          {escolhendoEsportes ? (
            <ScrollView style={styles.listaEsportes}>
              {esportes.map((item) => {
                const ativo = esportesIds.includes(item.id);

                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    style={({ hovered }) => [styles.esporteItem, (hovered || ativo) && styles.esporteAtivo]}
                    onPress={() => alternarEsporte(item.id)}
                  >
                    <Text style={styles.esporteNome}>{item.esporte}</Text>
                    <Text style={styles.marca}>{ativo ? '✓' : ''}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          {erro ? <Text style={styles.erro}>{erro}</Text> : null}

          <View style={styles.acoes}>
            <Pressable
              accessibilityRole="button"
              style={({ hovered, pressed }) => [styles.fechar, (hovered || pressed) && styles.fecharHover]}
              onPress={onClose}
              disabled={enviando}
            >
              <Text style={styles.fecharTexto}>‹  Fechar</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={enviando || carregando}
              style={({ hovered, pressed }) => [styles.adicionar, (hovered || pressed) && styles.adicionarHover]}
              onPress={() => void adicionar()}
            >
              <Text style={styles.adicionarTexto}>{enviando ? 'Adicionando...' : 'Adicionar'}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  fundo: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.overlay,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 22,
    paddingVertical: 22,
    gap: 12,
  },
  title: {
    textAlign: 'center',
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
  },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    fontSize: 16,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  esportes: {
    minHeight: 88,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 12,
    justifyContent: 'center',
  },
  esportesTexto: {
    color: colors.text,
    fontSize: 16,
  },
  placeholder: {
    color: colors.placeholder,
    fontSize: 16,
  },
  listaEsportes: {
    maxHeight: 180,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
  esporteItem: {
    minHeight: 40,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  esporteAtivo: {
    backgroundColor: colors.primarySoft,
  },
  esporteNome: {
    flex: 1,
    color: colors.text,
    fontSize: 15,
  },
  marca: {
    width: 20,
    textAlign: 'center',
    color: colors.primary,
    fontWeight: '700',
  },
  erro: {
    color: colors.dangerText,
    fontSize: 14,
    textAlign: 'center',
  },
  acoes: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 4,
  },
  fechar: {
    minHeight: 40,
    paddingHorizontal: 16,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.page,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fecharHover: {
    backgroundColor: colors.primarySoft,
  },
  fecharTexto: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  adicionar: {
    minHeight: 40,
    paddingHorizontal: 18,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  adicionarHover: {
    backgroundColor: colors.primaryHover,
  },
  adicionarTexto: {
    color: colors.surface,
    fontSize: 15,
    fontWeight: '700',
  },
});
