# Chess Game Specification

## Project Overview
- **Name**: Interactive Chess Game
- **Type**: Single HTML file with embedded CSS and JavaScript
- **Core**: Full chess game with playable moves, AI opponent, move validation
- **Target**: Browser-based play against AI

## Visual Specification

### Board
- 8x8 grid, alternating light/dark squares (#f0d9b5 / #b58863)
- Bottom-right corner: small square indicator
- Pieces: Unicode chess symbols (♔♕♖♗♘♙ / ♚♛♜♝♞♟)
- Font: "Segoe UI Symbol" or system symbol font

### Layout
- Centered board with 480px width (60px squares)
- Side panel: game info (turn indicator, captured pieces, status)
- Controls: New Game button, flip board toggle
- Color palette: Warm wood tones (#8b4513, #f5deb3)

### Effects
- Selected square: yellow highlight (#f6f669)
- Valid moves: semi-transparent green circles
- Last move: subtle blue tint on moved squares
- King in check: red tint on king's square

## Game Specification

### Rules
- All standard chess moves (castle, en passant, pawn promotion)
- Check and checkmate detection
- Stalemate detection
- Move history (algebraic notation)

### AI Opponent
- Minimax algorithm with alpha-beta pruning
- Search depth: 3 levels
- Piece values: P=100, N=320, B=330, R=500, Q=900, K=20000
- Position tables for piece-square evaluation

### Player
- White plays first (human)
- Click to select piece, click destination to move
- AI plays black automatically after player move

## Interaction

### Controls
- Mouse click: select/move pieces
- "New Game" button: reset board
- "Flip Board" button: rotate perspective

### Feedback
- Status text: "Your turn", "AI thinking...", "Check!", "Checkmate!", "Stalemate"
- Captured pieces display for both sides

## Acceptance Criteria
1. Board renders correctly with all pieces
2. All legal moves work (including special moves)
3. AI responds with legal moves within 5 seconds
4. Check/checkmate/stalemate properly detected
5. Game can be restarted
6. Board can be flipped
