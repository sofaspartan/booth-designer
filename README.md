# Booth Backdrop Designer

A client-side design tool for trade-show booth backdrops. Lay out panels in 3D, chain them at angles, place a podium, tables, and scale figures, and map uploaded graphics onto each face.

## Run

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

## Build

```bash
npm run build
npm run preview
```

The production build is static and self-contained. Designs, including uploaded JPEG and PNG graphics, stay in the browser in IndexedDB.

## Using the designer

- Add a panel, then set its width, height, and depth in feet and inches, or switch to metric.
- Drag objects on the floor grid. Orbit with the left mouse button on empty space, pan with the right button, and zoom with the wheel.
- Select a panel, choose an edge and a joint angle, then attach another panel. Straight runs, 90-degree corners, and arbitrary angles are supported.
- Add a podium or cube table and edit its size.
- Upload a JPEG or PNG, then drag it onto a face. Select a face to change cover or contain fit, or to clear the image.
- Place a person, chair, counter, or plant for scale. Drag them to move them, and delete or duplicate the selection.
- Undo, redo, and reset the scene from the toolbar. A refresh restores the current design.
