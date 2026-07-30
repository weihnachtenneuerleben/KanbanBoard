import { describe, expect, it } from 'vitest';
import { driveDirectUrl, getInitials, htmlToText, isAudioUrl } from './utils';

describe('htmlToText', () => {
  it('entfernt Tags und behält den Text', () => {
    expect(htmlToText('<p>Hallo <strong>Welt</strong></p>')).toBe('Hallo Welt');
  });

  it('wandelt <br> und Block-Enden in Zeilenumbrüche', () => {
    expect(htmlToText('a<br>b<br/>c')).toBe('a\nb\nc');
    expect(htmlToText('<p>eins</p><p>zwei</p>')).toBe('eins\nzwei');
  });

  it('dekodiert HTML-Entities', () => {
    expect(htmlToText('Fisch &amp; Chips&nbsp;&lt;3 &quot;top&quot; &#39;ok&#39;')).toBe(
      'Fisch & Chips <3 "top" \'ok\''
    );
  });

  it('gibt bei leer/undefined/null einen Leerstring zurück', () => {
    expect(htmlToText('')).toBe('');
    expect(htmlToText(undefined)).toBe('');
    expect(htmlToText(null)).toBe('');
  });
});

describe('driveDirectUrl', () => {
  it('schreibt Google-Drive-Share-Links ins Download-Format um', () => {
    expect(driveDirectUrl('https://drive.google.com/file/d/ABC-123_xyz/view?usp=sharing')).toBe(
      'https://drive.google.com/uc?export=download&id=ABC-123_xyz'
    );
  });

  it('lässt fremde URLs unverändert', () => {
    expect(driveDirectUrl('https://example.com/bild.png')).toBe('https://example.com/bild.png');
  });
});

describe('isAudioUrl', () => {
  it('erkennt Audio-Endungen auch mit Query-String', () => {
    expect(isAudioUrl('https://x.de/song.mp3?token=1')).toBe(true);
    expect(isAudioUrl('https://x.de/ton.WAV')).toBe(true);
    expect(isAudioUrl('song.mp3')).toBe(true);
  });

  it('lehnt Nicht-Audio ab', () => {
    expect(isAudioUrl('https://x.de/doku.pdf')).toBe(false);
    expect(isAudioUrl('https://x.de/mp3-info.html')).toBe(false);
  });
});

describe('getInitials', () => {
  it('nimmt die Anfangsbuchstaben der ersten beiden Wörter, groß', () => {
    expect(getInitials('Max Mustermann')).toBe('MM');
    expect(getInitials('Anna Maria Test')).toBe('AM');
  });

  it('kommt mit einem einzelnen Namen klar', () => {
    expect(getInitials('anna')).toBe('A');
  });
});
