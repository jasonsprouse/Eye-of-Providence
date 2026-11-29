// Auto-generated static MP3 narration manifest (voice: en_US-ryan-medium, 32 kbps mono MP3).
// Maps normalized narration text hashes to compact static files under public/audio/v/.

export interface NarrationClipMeta {
  file: string;
  sec: number;
}

export function normalizeNarrationText(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

export function hashNarrationText(text: string): string {
  const s = normalizeNarrationText(text);
  let h1 = 0x811c9dc5;
  let h2 = 0x050c5d1f;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c ^ (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return (h1 >>> 0).toString(36) + '_' + (h2 >>> 0).toString(36);
}

export const NARRATION_CLIPS: Record<string, NarrationClipMeta> = {
  'krkqtc_1wmglkd': {file: '01.mp3', sec: 27.6},
  '1n6x2iv_1uqpq6t': {file: '02.mp3', sec: 9.3},
  'umav1y_12sfub': {file: '03.mp3', sec: 8.9},
  'y14wrk_ck3q2': {file: '04.mp3', sec: 7},
  '1b5x410_ycu0ui': {file: '05.mp3', sec: 7},
  'a0qeic_1t1mua1': {file: '06.mp3', sec: 7.9},
  '1zp4tj_1dy9bpq': {file: '07.mp3', sec: 27.8},
  '1uq9e8s_l3reed': {file: '08.mp3', sec: 8.3},
  '8nzd4_1wk8z7l': {file: '09.mp3', sec: 7.7},
  '6on1ud_1rl0ba3': {file: '10.mp3', sec: 7.3},
  '1aqvd9k_1pnolnt': {file: '11.mp3', sec: 7.4},
  'xk950w_rvfzye': {file: '12.mp3', sec: 7.8},
  '1q5uejr_i93oq1': {file: '13.mp3', sec: 29},
  '7mezu1_k3c8dr': {file: '14.mp3', sec: 7.1},
  '4vg1fp_1rq5nno': {file: '15.mp3', sec: 8.1},
  'hxx2z7_z8zu0p': {file: '16.mp3', sec: 9.2},
  '10azn5y_j82ldj': {file: '17.mp3', sec: 5.9},
  '12rl937_d09day': {file: '18.mp3', sec: 7.3},
  '1lr9il8_8uqfnd': {file: '19.mp3', sec: 24.5},
  '121gqhx_l3wusb': {file: '20.mp3', sec: 7.7},
  'fn3nbw_jvt6k2': {file: '21.mp3', sec: 6.2},
  'd3zqji_x2ytcr': {file: '22.mp3', sec: 8.3},
  '12lkcov_10w8hfp': {file: '23.mp3', sec: 7.4},
  'g09fzy_1txry5w': {file: '24.mp3', sec: 7.7},
  '1llcddq_11ju2h7': {file: '25.mp3', sec: 34.8},
  '1jgbfyz_1qz0zw9': {file: '26.mp3', sec: 9},
  'ik080y_f1ds28': {file: '27.mp3', sec: 6.9},
  '1l12767_zdx7op': {file: '28.mp3', sec: 9.4},
  '1rxjkoj_8m7c2p': {file: '29.mp3', sec: 8.2},
  '1odoryi_yt1uqz': {file: '30.mp3', sec: 9.3},
  '1y02dmi_bixmx4': {file: '31.mp3', sec: 33.6},
  '2bqife_1e19g5o': {file: '32.mp3', sec: 8.1},
  'y5zkbg_1ldp0wp': {file: '33.mp3', sec: 9.5},
  '1t32dh0_1u86q3e': {file: '34.mp3', sec: 7.8},
  '1j0u29u_109a0oj': {file: '35.mp3', sec: 8.9},
  'fwr8fq_6mz9oc': {file: '36.mp3', sec: 9.3},
  '80sblz_12ut1vm': {file: '37.mp3', sec: 32.4},
  '1qvifho_fxik1l': {file: '38.mp3', sec: 8.4},
  '295rtl_1tv3jn3': {file: '39.mp3', sec: 9.5},
  '18tsffb_1w4bx29': {file: '40.mp3', sec: 10.4},
  '1uygeat_1ovjots': {file: '41.mp3', sec: 7.7},
  'bpmgc_18zqqm2': {file: '42.mp3', sec: 7},
  'u6e0bs_14xq9y6': {file: '43.mp3', sec: 33.8},
  '4f3w19_17nx554': {file: '44.mp3', sec: 7.3},
  '103tl4n_8zsf99': {file: '45.mp3', sec: 9.9},
  '1heg2la_1hzcy3f': {file: '46.mp3', sec: 6.8},
  'ihp8bj_1kfs5hl': {file: '47.mp3', sec: 9.7},
  'gmvs70_1ve5rvu': {file: '48.mp3', sec: 7},
  '1ml93a_bqybkk': {file: '49.mp3', sec: 30.6},
  'nhn0ev_1vk8zf1': {file: '50.mp3', sec: 10.5},
  '3qh13c_8h132e': {file: '51.mp3', sec: 9.2},
  '19uk4ac_9yg05y': {file: '52.mp3', sec: 7},
  '1jlgcgr_f3rmma': {file: '53.mp3', sec: 6},
  '11f4siw_1g54oiy': {file: '54.mp3', sec: 7.2},
  '15bb1g2_umjgcs': {file: '55.mp3', sec: 34.1},
  '1r5gkb3_1t905x1': {file: '56.mp3', sec: 6.7},
  'fttjqs_1pkez8u': {file: '57.mp3', sec: 6.5},
  '1jm7k4i_18oz94': {file: '58.mp3', sec: 7.3},
  'af0ok0_kcpvrp': {file: '59.mp3', sec: 9.3},
  '1e8m0q7_9ips45': {file: '60.mp3', sec: 7.6},
  '1knwd2e_7g2eu4': {file: '61.mp3', sec: 10.6},
  'ffa59w_h5ojcu': {file: '62.mp3', sec: 6.8},
  'sg8gx7_wyroxu': {file: '63.mp3', sec: 12.3},
  '1j9s801_rxwcc8': {file: '64.mp3', sec: 7.9},
  '1ft7pja_1rfns0w': {file: '65.mp3', sec: 13.6},
  'jpai7r_bwdbi5': {file: '66.mp3', sec: 7.7},
  'hbp527_1q7kgj1': {file: '67.mp3', sec: 13.8},
  '2hrwn1_c3zbhr': {file: '68.mp3', sec: 8},
  '1b811c0_1qivxex': {file: '69.mp3', sec: 10.2},
  '1u46kpl_1bqzx3z': {file: '70.mp3', sec: 7.1},
  '1ks0gbo_1g6esmu': {file: '71.mp3', sec: 9.7},
  '1j2cz06_6uh3j8': {file: '72.mp3', sec: 11.6},
  'avrnku_a8wks8': {file: '73.mp3', sec: 11.4},
  '1kauaz3_1i1e32l': {file: '74.mp3', sec: 12.6},
  'oz1xv0_4s7krx': {file: '75.mp3', sec: 12.3},
  '152ncja_pfffvr': {file: '76.mp3', sec: 20.8},
  '1som7qw_12k1oea': {file: '77.mp3', sec: 22.8},
  '1spgzkv_yqsla2': {file: '78.mp3', sec: 23.6},
  '1fl0eh2_ltu1dg': {file: '79.mp3', sec: 23.7},
  'bncadq_1et6nkb': {file: '80.mp3', sec: 22.2},
  'kgivb0_5dnftd': {file: '81.mp3', sec: 21.1},
  '1ylps7w_mhp5oq': {file: '82.mp3', sec: 23.9},
  '16g7ju6_1568miz': {file: '83.mp3', sec: 8},
  '1l2e0z0_1s29kja': {file: '84.mp3', sec: 13.6},
  '1rhmwfu_12jyd8f': {file: '85.mp3', sec: 9.9},
  's1n7qn_1paa889': {file: '86.mp3', sec: 25.7},
};

export function getNarrationClip(text: string): NarrationClipMeta | null {
  return NARRATION_CLIPS[hashNarrationText(text)] ?? null;
}
