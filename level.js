/* Brückenschlag – die 10 Level.
   gap: Breite der Schlucht, rise: Höhe der rechten Seite, anchors: feste Punkte (alles in Rasterfeldern zu 2 m).
   depth: Tiefe in m. zones: Sperrzonen [x0,y0,x1,y1]. mats: erlaubte Materialien.
   budget = 1 Stern, two/three = Kosten bis zu denen es 2 bzw. 3 Sterne gibt.
   plan: geprüfter Bauplan, der innerhalb der 3-Sterne-Grenze ans Ziel kommt. */
(function (root) {
  'use strict';
  const LEVELS = [
    { id: 'steg', name: 'Erster Steg', vehicle: 'van', gap: 4, depth: 11, top: 4, sky: 0,
      anchors: [[0, 0], [4, 0], [0, -2], [4, -2]], mats: ['road', 'wood'],
      tip: 'Eine Straße allein knickt ein. Stütze ihre Mitte mit zwei Holzbalken zum Fels.',
      budget: 2800, two: 2000, three: 1600,
      plan: [[0,0,2,0,'road'],[2,0,4,0,'road'],[0,-2,2,0,'wood'],[2,0,4,-2,'wood']] },
    { id: 'dreieck', name: 'Dreiecke', vehicle: 'van', gap: 6, depth: 12, top: 4, sky: 1,
      anchors: [[0, 0], [6, 0]], mats: ['road', 'wood'],
      tip: 'Dreiecke verformen sich nicht. Setze sie über oder unter die Straße.',
      budget: 3700, two: 2700, three: 2100,
      plan: [[0,0,2,1,'road'],[2,1,4,1,'road'],[4,1,6,0,'road'],[2,0,2,1,'wood'],[0,0,2,0,'wood'],[2,0,4,1,'wood']] },
    { id: 'bach', name: 'Am Wildbach', vehicle: 'truck', gap: 8, depth: 14, top: 5, sky: 2,
      anchors: [[0, 0], [8, 0], [0, -3], [8, -3]], mats: ['road', 'wood', 'steel'],
      tip: 'Die unteren Felspunkte tragen mit. Lange Stäbe gibt es nur aus Stahl.',
      budget: 7000, two: 5100, three: 4100,
      plan: [[0,0,2,0,'road'],[2,0,4,0,'road'],[4,0,6,0,'road'],[6,0,8,0,'road'],[6,-2,8,-3,'steel'],[0,-3,1,-1,'wood'],[6,-2,8,0,'wood'],[4,0,6,-2,'wood'],[0,0,1,-1,'wood'],[6,-2,6,0,'wood'],[1,-1,2,0,'wood']] },
    { id: 'pfeiler', name: 'Alter Pfeiler', vehicle: 'tipper', gap: 12, depth: 15, top: 5, sky: 0,
      anchors: [[0, 0], [12, 0], [6, -2]], pillars: [{ x: 6, top: -2 }], mats: ['road', 'wood', 'steel'],
      tip: 'Der Pfeiler teilt die Strecke in zwei kurze Brücken.',
      budget: 10600, two: 7700, three: 6100,
      plan: [[0,0,2,0,'road'],[2,0,4,0,'road'],[4,0,6,0,'road'],[6,0,8,0,'road'],[8,0,10,0,'road'],[10,0,12,0,'road'],[2,0,2,1,'wood'],[6,-2,8,0,'steel'],[10,0,10,1,'wood'],[10,1,12,0,'wood'],[2,1,4,0,'wood'],[4,0,6,-2,'steel'],[8,0,10,1,'wood'],[0,0,2,1,'wood'],[6,-2,6,0,'wood']] },
    { id: 'bergauf', name: 'Bergauf', vehicle: 'truck', gap: 10, rise: 2, depth: 14, top: 7, sky: 3,
      anchors: [[0, 0], [10, 2], [0, -2], [10, 0]], mats: ['road', 'wood', 'steel'],
      tip: 'Verteile die Steigung. Ein Straßenstück schafft höchstens ein Feld Höhe auf zwei Feldern Länge.',
      budget: 11700, two: 8500, three: 6700,
      plan: [[0,0,2,0,'road'],[2,0,4,1,'road'],[4,1,6,2,'road'],[6,2,8,3,'road'],[8,3,10,2,'road'],[1,1,2,0,'wood'],[1,1,3,2,'steel'],[3,2,4,1,'wood'],[3,2,6,2,'steel'],[6,2,10,0,'steel'],[0,0,1,1,'steel'],[2,0,3,2,'wood']] },
    { id: 'schiff', name: 'Freie Durchfahrt', vehicle: 'truck', gap: 10, depth: 10, top: 6, sky: 1, water: 4,
      anchors: [[0, 0], [10, 0]], zones: [[0, -9, 10, 0]], mats: ['road', 'wood', 'steel'],
      tip: 'Unter der Straße ist kein Platz. Das Fachwerk muss nach oben.',
      budget: 12300, two: 8900, three: 7100,
      plan: [[0,0,2,0,'road'],[2,0,4,0,'road'],[4,0,6,0,'road'],[6,0,8,0,'road'],[8,0,10,0,'road'],[2,0,2,1,'wood'],[2,1,4,0,'wood'],[6,2,8,0,'wood'],[4,0,6,2,'wood'],[6,0,6,2,'wood'],[6,2,10,0,'steel'],[2,1,6,2,'steel'],[0,0,2,1,'steel']] },
    { id: 'holz', name: 'Nur Holz', vehicle: 'truck', gap: 10, depth: 15, top: 6, sky: 2,
      anchors: [[0, 0], [10, 0], [0, -3], [10, -3]], mats: ['road', 'wood'],
      tip: 'Ohne Stahl zählt die Form. Leite die Last auf vielen Wegen in den Fels.',
      budget: 9300, two: 6800, three: 5400,
      plan: [[0,0,2,0,'road'],[2,0,4,0,'road'],[4,0,6,0,'road'],[6,0,8,0,'road'],[8,0,10,0,'road'],[4,-2,6,-2,'wood'],[6,-2,6,0,'wood'],[4,-2,6,0,'wood'],[9,-2,10,0,'wood'],[2,0,4,-2,'wood'],[9,-2,10,-3,'wood'],[2,-1,2,0,'wood'],[4,-2,4,0,'wood'],[0,-3,2,-1,'wood'],[6,-2,8,0,'wood'],[0,0,2,-1,'wood'],[8,0,9,-2,'wood']] },
    { id: 'seil', name: 'Zwei Türme', vehicle: 'truck', gap: 14, depth: 18, top: 6, sky: 3,
      anchors: [[0, 0], [14, 0], [0, 4], [14, 4]], towers: [[0, 4], [14, 4]], zones: [[0, -9, 14, 0]], mats: ['road', 'wood', 'steel'],
      tip: 'Hänge die Straße an den Türmen auf. Stahl reicht am weitesten.',
      budget: 16600, two: 12000, three: 9500,
      plan: [[0,0,2,0,'road'],[2,0,4,0,'road'],[4,0,6,0,'road'],[6,0,8,0,'road'],[8,0,10,0,'road'],[10,0,12,0,'road'],[12,0,14,0,'road'],[0,0,2,2,'wood'],[2,2,4,0,'wood'],[10,0,11,2,'wood'],[2,0,2,2,'wood'],[11,2,14,4,'steel'],[8,1,10,0,'wood'],[11,2,12,0,'wood'],[8,1,11,2,'steel'],[11,2,14,0,'steel'],[8,0,8,1,'wood'],[0,4,2,2,'steel'],[6,0,8,1,'wood']] },
    { id: 'schwer', name: 'Schwertransport', vehicle: 'semi', gap: 12, depth: 16, top: 6, sky: 0,
      anchors: [[0, 0], [12, 0], [0, -3], [12, -3]], mats: ['road', 'wood', 'steel'],
      tip: 'Der Sattelzug verteilt 26 Tonnen auf vier Achsen. Verstärke zuerst, was rot wird.',
      budget: 15900, two: 11500, three: 9200,
      plan: [[0,0,2,0,'road'],[2,0,4,0,'road'],[4,0,6,0,'road'],[6,0,8,0,'road'],[8,0,10,0,'road'],[10,0,12,0,'road'],[2,0,4,1,'steel'],[4,0,5,1,'wood'],[5,1,6,0,'wood'],[4,1,5,1,'steel'],[6,0,7,1,'wood'],[7,1,8,0,'wood'],[5,1,7,1,'steel'],[8,0,8,1,'steel'],[7,1,8,1,'steel'],[8,1,10,0,'steel'],[0,-3,2,0,'steel'],[10,0,12,-3,'steel'],[4,0,4,1,'steel']] },
    { id: 'schlucht', name: 'Die große Schlucht', vehicle: 'semi', gap: 18, depth: 20, top: 7, sky: 2,
      anchors: [[0, 0], [18, 0], [0, -3], [18, -3], [9, -4]], pillars: [{ x: 9, top: -4, w: 1 }], mats: ['road', 'wood', 'steel'],
      tip: 'Ein Pfeiler, 36 Meter, der schwerste Laster. Spare erst, wenn es hält.',
      budget: 27800, two: 20200, three: 16000,
      plan: [[0,0,2,0,'road'],[2,0,4,0,'road'],[4,0,6,0,'road'],[6,0,8,0,'road'],[8,0,10,0,'road'],[10,0,12,0,'road'],[12,0,14,0,'road'],[14,0,16,0,'road'],[16,0,18,0,'road'],[8,0,9,1,'steel'],[9,1,10,0,'wood'],[14,0,15,1,'wood'],[15,1,16,0,'steel'],[12,2,15,1,'steel'],[0,0,4,2,'steel'],[16,0,18,-3,'steel'],[10,0,12,2,'wood'],[0,-3,2,0,'steel'],[9,1,12,2,'steel'],[12,0,12,2,'wood'],[4,2,8,0,'steel'],[12,2,14,0,'wood'],[4,0,4,2,'wood'],[4,2,6,0,'steel'],[8,0,9,-4,'steel']] }
  ];
  if (typeof module !== 'undefined' && module.exports) module.exports = LEVELS; else root.LEVELS = LEVELS;
})(typeof window !== 'undefined' ? window : this);
