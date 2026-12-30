// =============================================================================
// Tema do Painel Admin (estilo Mercado Pago) alimentado pelas cores da loja
// configuradas em /admin/customizer (GET/PUT /configuracoes/appearance).
//
// Mapeamento:
//   BTN_PRIMARY_BG        -> cor principal (botões, links, menu ativo, foco)
//   BTN_PRIMARY_TEXT      -> texto dentro dos botões principais
//   HEADER_PRIMARY_COLOR  -> barra superior do painel
//   HEADER_SECONDARY_COLOR-> faixa de destaque abaixo da barra superior
//   BODY_BG_COLOR         -> fundo das páginas (só se for claro, modo claro)
//   SITE_TEXT_COLOR       -> cor do texto (só se for escuro, modo claro)
// =============================================================================
import api from '../services/api';

const CACHE_KEY = 'adminThemeColors';

export const MP_DEFAULTS = {
    primary: '#009ee3',
    onPrimary: '#ffffff',
    headerBg: '#ffffff',
    accent: '#009ee3',
    bg: '#f5f5f5',
    text: '#1a1a1a',
};

// Valor padrão do backend quando a loja nunca escolheu cor: tratamos como "não definido"
const BOOTSTRAP_DEFAULT_BLUE = '#0d6efd';

const normalizeHex = (value) => {
    if (typeof value !== 'string') return null;
    let hex = value.trim().toLowerCase();
    if (!hex.startsWith('#')) hex = `#${hex}`;
    if (/^#[0-9a-f]{3}$/.test(hex)) {
        hex = `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`;
    }
    return /^#[0-9a-f]{6}$/.test(hex) ? hex : null;
};

const hexToRgb = (hex) => {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

const rgbToHex = ([r, g, b]) =>
    `#${[r, g, b].map((c) => Math.round(Math.max(0, Math.min(255, c))).toString(16).padStart(2, '0')).join('')}`;

// Mistura a cor com preto (amount > 0) ou branco (amount < 0)
const shade = (hex, amount) => {
    const rgb = hexToRgb(hex);
    const target = amount > 0 ? 0 : 255;
    const t = Math.abs(amount);
    return rgbToHex(rgb.map((c) => c + (target - c) * t));
};

const luminance = (hex) => {
    const [r, g, b] = hexToRgb(hex).map((c) => {
        const v = c / 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

// Escurece reduzindo a luminosidade em HSL (mantém a cor "viva", sem acinzentar)
const darkenKeepSaturation = (hex, step) => {
    let [r, g, b] = hexToRgb(hex).map((c) => c / 255);
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0, l = (max + min) / 2;
    if (max !== min) {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
        else if (max === g) h = (b - r) / d + 2;
        else h = (r - g) / d + 4;
        h /= 6;
    }
    l = Math.max(0, l - step);
    const hue2rgb = (p, q, t) => {
        if (t < 0) t += 1; if (t > 1) t -= 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
        return p;
    };
    if (s === 0) { r = g = b = l; } else {
        const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
        const p = 2 * l - q;
        r = hue2rgb(p, q, h + 1 / 3); g = hue2rgb(p, q, h); b = hue2rgb(p, q, h - 1 / 3);
    }
    return rgbToHex([r * 255, g * 255, b * 255]);
};

const contrastText =(hex) => (luminance(hex) > 0.45 ? 'rgba(0, 0, 0, 0.9)' : '#ffffff');

// Converte as configurações da loja em cores do painel
export const resolveAdminColors = (settings = {}) => {
    const btn = normalizeHex(settings.BTN_PRIMARY_BG);
    let primary = btn && btn !== BOOTSTRAP_DEFAULT_BLUE ? btn : MP_DEFAULTS.primary;
    // Cor clara demais (ex.: azul bebê) deixa botões com cara de desabilitado e texto ilegível:
    // escurece mantendo o mesmo tom até ficar legível com texto branco.
    for (let i = 0; i < 20 && luminance(primary) > 0.2; i++) primary = darkenKeepSaturation(primary, 0.04);

    const btnText = normalizeHex(settings.BTN_PRIMARY_TEXT);
    // Garante leitura: se o texto escolhido tiver pouco contraste, calcula automaticamente
    const onPrimary = btnText && Math.abs(luminance(btnText) - luminance(primary)) > 0.25
        ? btnText
        : contrastText(primary);

    const headerBg = normalizeHex(settings.HEADER_PRIMARY_COLOR) || MP_DEFAULTS.headerBg;

    const secondary = normalizeHex(settings.HEADER_SECONDARY_COLOR);
    const accent = secondary && luminance(secondary) < 0.85 ? secondary : primary;

    const bodyBg = normalizeHex(settings.BODY_BG_COLOR);
    const bg = bodyBg && luminance(bodyBg) > 0.6 ? bodyBg : MP_DEFAULTS.bg;

    const siteText = normalizeHex(settings.SITE_TEXT_COLOR);
    const text = siteText && luminance(siteText) < 0.12 ? siteText : MP_DEFAULTS.text;

    return { primary, onPrimary, headerBg, accent, bg, text };
};

export const applyAdminColors = (colors) => {
    const root = document.documentElement;
    const c = { ...MP_DEFAULTS, ...colors };
    const [r, g, b] = hexToRgb(c.primary);

    const vars = {
        '--az-primary': c.primary,
        '--az-primary-rgb': `${r}, ${g}, ${b}`,
        '--az-primary-hover': shade(c.primary, 0.14),
        '--az-primary-active': shade(c.primary, 0.26),
        '--az-primary-soft': `rgba(${r}, ${g}, ${b}, 0.10)`,
        '--az-primary-soft-hover': `rgba(${r}, ${g}, ${b}, 0.18)`,
        '--az-on-primary': c.onPrimary,
        '--az-header-bg': c.headerBg,
        '--az-header-text': contrastText(c.headerBg),
        '--az-header-border': luminance(c.headerBg) > 0.85 ? 'rgba(0, 0, 0, 0.08)' : 'transparent',
        '--az-accent': c.accent,
        '--az-bg-light': c.bg,
        '--az-text-light': c.text,
    };

    Object.entries(vars).forEach(([k, v]) => root.style.setProperty(k, v));
    // Permite ao modo escuro escurecer um topo branco/claro
    root.setAttribute('data-az-header', luminance(c.headerBg) > 0.7 ? 'light' : 'dark');
};

// Aplica direto a partir do objeto de configurações (usado pelo Customizer ao vivo)
export const applyAdminThemeFromSettings = (settings) => {
    const colors = resolveAdminColors(settings);
    applyAdminColors(colors);
    return colors;
};

// Carrega do cache (instantâneo) e depois atualiza pela API
export const loadAdminTheme = async () => {
    try {
        const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
        applyAdminColors(cached || MP_DEFAULTS);
    } catch {
        applyAdminColors(MP_DEFAULTS);
    }

    try {
        const { data } = await api.get('/configuracoes/appearance');
        if (data && typeof data === 'object') {
            const colors = applyAdminThemeFromSettings(data);
            localStorage.setItem(CACHE_KEY, JSON.stringify(colors));
            if (data.SITE_TITLE) localStorage.setItem('adminStoreTitle', data.SITE_TITLE);
            if (data.LOGO_URL) localStorage.setItem('adminStoreLogo', data.LOGO_URL); else localStorage.removeItem('adminStoreLogo');
        }
    } catch {
        // Sem conexão ou sem loja: mantém o cache / padrão
    }
};

export const saveAdminThemeCache = (settings) => {
    const colors = applyAdminThemeFromSettings(settings);
    localStorage.setItem(CACHE_KEY, JSON.stringify(colors));
};
