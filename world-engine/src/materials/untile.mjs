// The parts of the shader that hides the repeat of a tile, and what fills in its numbers. Written by tools/made.mjs in the World Engine's repository from Textures/public/untile.js there; change it there.
/* eslint-disable */
import{ClampToEdgeWrapping,CustomBlending,DataTexture,FloatType,LinearFilter,LinearMipmapLinearFilter,MaxEquation,MeshDepthMaterial,NearestFilter,NormalBlending,OneFactor,RepeatWrapping,RGBADepthPacking,RGBAFormat,ShaderChunk,SRGBColorSpace,Vector4,ZeroFactor}from"three";var FITS=8,LENGTHS=16,COMMON=`
uniform vec4 untilePatch; // patches per tile across and up, softness, weight of height
uniform vec4 untileSteps; // steps per tile across and up, lean, patches round a closed shape
uniform vec4 untileRows;  // strips per tile, units per tile, units that stay together, strips in the bond; or places across and up the field that units are dealt out over, if they are; or, of pieces, twice the places for them across and up, if there are any, and how far inside a patch all of them are its own
uniform vec4 untileSet;   // where the joints of each strip in the bond lie (rows); how far pieces lean, and how wide the edge of a fitted one is (pieces); or where the edge ends and the face begins, how round corners are, and whether the middle gives the shape (cells)
uniform vec4 untileEdges[ 12 ]; // where strips of uneven width begin
uniform vec4 untileGrid;  // shape of a unit (units), stride between strips (rows), weight of height (pieces) or whether the level is smooth (lines); units across, claim of bare ground, or whether bands fork; ratio or units up, or pieces lie apart; edges in use, or shade deep in a heap
uniform vec4 untileClear; // the widest spot of bare ground, and its radius, or half a joint; how far pieces reach that fit edge to edge, or 0. Of cells the places of the grid, their height, and how far lines stray
uniform vec4 untileMode;  // 0 off, 1 free, 2 rows, 3 units, 4 still, 5 pieces, 6 cells, 7 lines; upright; tiles round a closed shape; height known
uniform vec4 untileTone;  // strength, drifts per tile across and up, drifts round a closed shape
uniform float untileFlat; // how much contrast an average of patches loses: 1 if they have nothing in common
uniform vec4 untileJoint; // usual length between two joints at which a strip is parted, in tiles; how far that varies; lengths round a closed shape; how far courses wander

vec2 untileA, untileB, untileC, untileD;
vec4 untileW;
float untileLit = 1.0; // less for pieces that show from under others
vec2 untileTilt = vec2( 0.0 ); // which way the piece that shows leans

vec2 untileRandom( ivec2 p, int k ) {
	uvec2 v = uvec2( p ) + uint( k ) * uvec2( 7919u, 104729u );
	v = v * 1664525u + 1013904223u;
	v.x += v.y * 1664525u;
	v.y += v.x * 1664525u;
	v ^= v >> 16u;
	v.x += v.y * 1664525u;
	v.y += v.x * 1664525u;
	v ^= v >> 16u;
	return vec2( v & 65535u ) / 65536.0;
}
int untileRound( int a, int n ) {
	return n > 0 ? ( a % n + n ) % n : a;
}
float untileNoise( vec2 p, int n ) {
	vec2 i = floor( p );
	vec2 f = p - i;
	f = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 );
	ivec2 a = ivec2( i );
	int x0 = untileRound( a.x, n );
	int x1 = untileRound( a.x + 1, n );
	return mix(
		mix( untileRandom( ivec2( x0, a.y ), 5 ).x, untileRandom( ivec2( x1, a.y ), 5 ).x, f.x ),
		mix( untileRandom( ivec2( x0, a.y + 1 ), 5 ).x, untileRandom( ivec2( x1, a.y + 1 ), 5 ).x, f.x ), f.y );
}
vec2 untileShift( ivec2 id ) {
	id.x = untileRound( id.x, int( untileSteps.w ) );
	vec2 r = untileRandom( id, 1 );
	// The three patches that meet come from different thirds of the tile, so that nothing shows twice side by side.
	if ( min( untileSteps.x, untileSteps.y ) > - 0.5 ) r.y = ( float( untileRound( id.x - id.y, 3 ) ) + 0.75 * r.y ) / 3.0;
	vec2 n = max( untileSteps.xy, 1.0 );
	vec2 q = floor( r * n ) / n;
	vec2 m = vec2(
		untileSteps.x > 0.5 ? q.x : untileSteps.x < - 0.5 ? 0.0 : r.x,
		untileSteps.y > 0.5 ? q.y : untileSteps.y < - 0.5 ? 0.0 : r.y );
	return vec2( m.x + m.y * untileSteps.z, m.y );
}
/** Stripes, veins and tracks wander a little from a straight line. */
vec2 untileWander( vec2 uv ) {
	if ( untileJoint.w <= 0.0 ) return uv;
	float per = untileTone.w > 0.5 ? max( 1.0, floor( untileMode.z * 0.8 + 0.5 ) ) / untileMode.z : 0.8;
	float far = ( untileNoise( vec2( uv.x * per, uv.y * 0.8 + 91.0 ), int( untileMode.z * per + 0.5 ) ) * 2.0 - 1.0 ) * untileJoint.w;
	return uv + ( untileMode.y > 0.5 ? vec2( far, 0.0 ) : vec2( 0.0, far ) );
}
/** The three patches that meet round this point, and how near each is. */
void untileNear( vec2 uv, out ivec2 a, out ivec2 b, out ivec2 c, out vec3 w ) {
	vec2 st = uv * untilePatch.xy;
	vec2 sk = vec2( st.x - st.y * 0.57735027, st.y * 1.15470054 );
	vec2 o = floor( sk );
	vec2 f = sk - o;
	float z = 1.0 - f.x - f.y;
	float s = z <= 0.0 ? 1.0 : 0.0;
	float q = 2.0 * s - 1.0;
	w = vec3( - z * q, s - f.y * q, s - f.x * q );
	ivec2 id = ivec2( o );
	int i = int( s );
	a = id + ivec2( i, i );
	b = id + ivec2( i, 1 - i );
	c = id + ivec2( 1 - i, i );
}
/** Takes those patches from different parts of the tile. */
void untileFree( vec2 uv ) {
	uv = untileWander( uv );
	ivec2 a, b, c;
	vec3 w;
	untileNear( uv, a, b, c, w );
	untileW = vec4( w, 0.0 );
	untileA = uv + untileShift( a );
	untileB = uv + untileShift( b );
	untileC = uv + untileShift( c );
}
float untileEdge( int i, int n ) {
	return i >= n ? 1.0 : untileEdges[ i >> 2 ][ i & 3 ];
}
/** Where one length of a strip ends and the next begins, counted in lengths. */
float untileEnd( int row, int i ) {
	float e = float( i ) + untileJoint.y * ( untileRandom( ivec2( row, untileRound( i, int( untileJoint.z ) ) ), 6 ).x - 0.5 );
	float units = untileRows.y * untileJoint.x;
	return units > 0.0 ? floor( e * units + 0.5 ) / units : e;
}
/** Slides each course or board along, and swaps it with another of its kind. */
void untileSlide( vec2 uv ) {
	bool up = untileMode.y > 0.5;
	if ( untileJoint.w > 0.0 ) {
		// Courses of a rough wall rise and fall, and stones lean.
		float per = untileTone.w > 0.5 ? max( 1.0, floor( untileMode.z * 3.0 + 0.5 ) ) / untileMode.z : 3.0;
		int all = int( untileMode.z * per + 0.5 );
		vec2 q = vec2( uv.x * per, uv.y * 3.0 );
		uv += ( vec2( untileNoise( q + vec2( 0.0, 91.0 ), all ) * 0.6, untileNoise( q, all ) ) * 2.0 - vec2( 0.6, 1.0 ) ) * untileJoint.w;
	}
	vec2 p = up ? uv.yx : uv;
	float n = untileRows.x;
	float units = untileRows.y;
	float run = untileRows.z;
	float bond = untileRows.w;
	int edges = int( untileGrid.w );
	float tile = floor( p.y );
	float y = p.y - tile;
	float row;
	if ( edges > 0 ) {
		int a = 0;
		int b = edges;
		for ( int i = 0; i < 6 && b - a > 1; i ++ ) {
			int m = ( a + b ) >> 1;
			if ( untileEdge( m, edges ) <= y ) a = m;
			else b = m;
		}
		row = tile * n + float( a );
	} else row = floor( p.y * n );
	ivec2 id = ivec2( int( row ), 0 );
	if ( up ) id.x = untileRound( id.x, int( untileMode.z * n + 0.5 ) );
	// Where this length begins and ends, and where in it the point lies.
	float from = 0.0;
	float span = 0.0;
	float at = 0.0;
	if ( untileJoint.x > 0.0 ) {
		// Neighbours are parted in different places.
		at = p.x / untileJoint.x + fract( float( id.x ) * 0.618034 );
		id.y = int( floor( at + 0.5 ) );
		from = untileEnd( id.x, id.y );
		if ( at < from ) from = untileEnd( id.x, -- id.y );
		span = untileEnd( id.x, id.y + 1 ) - from;
		id.y = untileRound( id.y, int( untileJoint.z ) );
	} else if ( run > 0.5 ) {
		at = p.x * units - untileSet[ int( mod( row, bond ) + 0.5 ) ];
		float all = up ? 0.0 : untileMode.z * units;
		if ( all > 0.5 ) at = mod( at, all );
		id.y = int( floor( ( at + floor( untileRandom( id, 2 ).x * run ) ) / run ) );
	}
	float r = untileRandom( id, 3 ).x;
	float along = units > 0.5 ? floor( r * units ) / units : units < - 0.5 ? 0.0 : r;
	float across = 0.0;
	float other = mod( row, n );
	if ( bond > 0.5 ) {
		// Strips change places by a fixed stride, so that two alike never lie side by side.
		float sets = floor( n / bond + 0.5 );
		float i = mod( floor( row / bond ), sets );
		float pick = untileRandom( ivec2( up ? untileRound( int( tile ), int( untileMode.z ) ) : int( tile ), id.y ), 4 ).x;
		// Nor one after the other: lengths that follow come from different thirds of them.
		if ( span > 0.0 || run > 0.5 ) pick = ( float( untileRound( id.y, 3 ) ) + 0.75 * pick ) / 3.0;
		float j = i * untileGrid.x + floor( pick * sets );
		if ( edges > 0 ) {
			float low = untileEdge( int( i ), edges );
			float wide = untileEdge( int( i ) + 1, edges ) - low;
			for ( int k = 0; k < 6; k ++ ) {
				int q = int( mod( j + float( k ), sets ) );
				float to = untileEdge( q, edges );
				float as = untileEdge( q + 1, edges ) - to;
				if ( as < wide * 1.25 && wide < as * 1.25 ) {
					across = to + ( y - low ) * as / wide - y;
					other = float( q );
					break;
				}
			}
		} else {
			across = ( mod( j, sets ) - i ) * bond / n;
			other += ( mod( j, sets ) - i ) * bond;
		}
	}
	if ( span > 0.0 ) {
		// The strip is shown from one of its joints to another about as far off as this length is long.
		float play = untileJoint.y + ( units > 0.5 ? 1.0 / ( units * untileJoint.x ) : 0.0 );
		int about = int( clamp( ( ( span - 1.0 ) / play * 0.5 + 0.5 ) * ${LENGTHS}.0, 0.0, ${LENGTHS-1}.0 ) );
		vec2 part = untilePart( ivec2( int( r * ${FITS}.0 ), int( other + 0.5 ) * ${LENGTHS} + about ) ).xy;
		along = mix( part.x, part.y, ( at - from ) / span ) - p.x;
	}
	untileA = uv + ( up ? vec2( across, along ) : vec2( along, across ) );
	untileB = untileC = untileD = untileA;
	untileW = vec4( 1.0, 0.0, 0.0, 0.0 );
}
float untileOdd( float v ) {
	return mod( v, 2.0 );
}
/** Finds which unit of a regular pattern lies here, and swaps it with another of the same shape. */
void untileSwap( vec2 uv ) {
	// Patterns are measured from the top down.
	vec2 p = vec2( uv.x, - uv.y );
	int shape = int( untileGrid.x );
	float c = untileGrid.y;
	float r = untileGrid.z;
	vec2 id;
	vec2 m;
	int part = 0;
	float per = c;
	if ( shape == 1 ) {
		per = 2.0 * r * c;
		vec2 g = floor( p * per );
		float k = mod( g.x - g.y, 2.0 * r );
		part = k < r ? 0 : 1;
		id = part == 0 ? vec2( g.x - k, g.y ) : vec2( g.x, g.y - 2.0 * r + 1.0 + k );
	} else if ( shape == 2 ) {
		per = 2.0 * c;
		vec2 q = p * per;
		id = floor( q );
		q -= id;
		part = int( floor( ( untileOdd( id.x + id.y ) > 0.5 ? q.y : q.x ) * r ) );
	} else if ( shape == 3 ) {
		float x = p.x * c;
		id.x = floor( x );
		x -= id.x;
		id.y = floor( p.y * r + ( untileOdd( id.x ) > 0.5 ? x : 1.0 - x ) * r / c );
	} else if ( shape == 4 ) {
		vec2 q = p * vec2( c, r );
		float best = 9.0;
		for ( int i = - 1; i <= 1; i ++ ) {
			float j = floor( q.y ) + float( i );
			float x = floor( q.x - untileOdd( j ) * 0.5 );
			float d = length( vec2( q.x - x - 0.5 - untileOdd( j ) * 0.5, ( q.y - j - 0.5 ) * c / r ) );
			if ( d < best ) {
				best = d;
				id = vec2( x, j );
			}
		}
	} else if ( shape == 5 ) {
		vec2 q = p * c;
		vec2 f = abs( fract( q ) - 0.5 );
		part = f.x + f.y < 0.72 ? 0 : 1;
		id = floor( part == 0 ? q : q + 0.5 );
	} else if ( shape == 6 ) {
		vec2 q = p * vec2( c, 2.0 * c );
		for ( int i = 0; i < 3; i ++ ) {
			float j = ceil( q.y - 1.0 ) + float( i );
			float s = untileOdd( j ) * 0.5;
			id = vec2( floor( q.x - s + 0.5 ), j );
			if ( length( vec2( q.x - id.x - s, ( q.y - j ) * 0.5 ) ) < 0.5 ) break;
		}
	} else if ( shape == 7 ) {
		per = 2.0 * c;
		vec2 q = p * c;
		float w = 0.25 * cos( 6.2831853 * q.y );
		id.x = floor( q.x * 2.0 ) + 1.0;
		for ( int i = 0; i < 3 && id.x * 0.5 + ( untileOdd( id.x ) > 0.5 ? - w : w ) > q.x; i ++ ) id.x -= 1.0;
		id.y = untileOdd( id.x ) > 0.5 ? floor( q.y + 0.5 ) : floor( q.y );
	} else if ( shape == 8 ) {
		vec2 q = p * c;
		id = floor( q );
		ivec2 l = ivec2( ( q - id ) * 3.0 );
		part = l == ivec2( 1 ) ? 4 : l.y == 0 && l.x < 2 ? 0 : l.x == 2 && l.y < 2 ? 1 : l.y == 2 && l.x > 0 ? 2 : 3;
	} else id = floor( p * vec2( c, r ) );

	int place = untileRound( int( id.x ), int( untileMode.z * per + 0.5 ) );
	vec3 q;
	if ( untileRows.x > 0.5 ) {
		vec2 at = vec2( float( place ), id.y );
		if ( shape == 1 ) at.x = floor( ( at.x - at.y + float( part ) ) / ( 2.0 * r ) + 0.5 );
		q = untilePart( ivec2( mod( at, untileRows.xy ) ) + ivec2( 0, part * int( untileRows.y ) ) );
	} else q = vec3( untileRandom( ivec2( place, int( id.y ) ), 11 + part ), untileRandom( ivec2( id ), 23 + part ).x );
	if ( shape == 1 ) {
		m.y = floor( q.y * per ) / per;
		m.x = floor( q.x * c ) / c + m.y;
	} else if ( shape == 2 ) {
		float b = floor( q.y * per );
		m = vec2( floor( q.x * c ) * 2.0 + untileOdd( b ), b ) / per;
		float k = ( floor( q.z * r ) - float( part ) ) / ( r * per );
		if ( untileOdd( id.x + id.y ) > 0.5 ) m.y += k;
		else m.x += k;
	} else if ( shape == 3 ) m = vec2( floor( q.x * c * 0.5 ) * 2.0 / c, floor( q.y * r ) / r );
	else if ( shape == 4 || shape == 6 || shape == 7 ) {
		float h = shape == 4 ? r : 2.0 * c;
		float b = floor( q.y * h );
		m = vec2( ( floor( q.x * c ) + untileOdd( b ) * 0.5 ) / c, b / h );
	} else if ( shape == 0 ) m = floor( q.xy * untileSteps.xy ) / untileSteps.xy;
	else m = floor( q.xy * c ) / c;

	untileA = untileB = untileC = untileD = uv + vec2( m.x, - m.y );
	untileW = vec4( 1.0, 0.0, 0.0, 0.0 );
}
/** Lets the higher surface win where patches meet, so that stones and leaves stay whole. */
void untileWeigh( vec3 h ) {
	vec3 b = untileW.xyz * 3.0 + h * untilePatch.w;
	b = max( b - max( b.x, max( b.y, b.z ) ) + untilePatch.z, 0.0 );
	untileW = vec4( b / ( b.x + b.y + b.z ), 0.0 );
}
`,CELLS=`
uniform sampler2D untileSites; // what there is to know of the cell in each place of the grid; see cellTable
uniform vec4 untileSpan; // from where to where in their places the points of cells lie

/** How far the lines between cells stray at a point of the tile, or round about it. */
vec2 untileStray( vec2 p, float level ) {
	return ( textureLod( untilePieces, p, level ).xy * 255.0 - 128.0 ) / 127.0 * untileClear.w;
}
// The walls of the cell at hand: which way each lies from the point of the cell, and how far off. First those that it
// has here, then, from the 24th on, those that the cell whose face it shows has on the tile.
vec3 untileWall[ 36 ];
/** Where to look up a place of the grid, as the part of the tile that lies so far off has it. */
ivec2 untilePlace( ivec2 place, vec2 by ) {
	ivec2 n = ivec2( untileClear.xy );
	return ( ( place + ivec2( floor( by * untileClear.xy + 0.5 ) ) ) % n + n ) % n;
}
/**
 * What is known of the cell there. Part 0: where in its place its point lies, and its middle seen from there.
 * 1 and 2: how far its face reaches eight ways from its middle. 3: how wide its edge can be, how far in from its
 * sides the face begins, and how far out beyond them there is still nothing but joint. From 4 on its walls.
 */
vec4 untileSite( ivec2 place, int part ) {
	return texelFetch( untileSites, place + ivec2( 0, part * int( untileClear.y ) ), 0 );
}
/** The patch that a place lies in. */
ivec2 untileHome( ivec2 place ) {
	ivec2 a, b, c;
	vec3 w;
	untileNear( ( vec2( place ) + 0.5 ) / untileClear.xy, a, b, c, w );
	return w.x >= w.y && w.x >= w.z ? a : w.y >= w.z ? b : c;
}
/** The line halfway to a neighbour: which way that lies, and how far off the line is. */
vec3 untileHalf( vec2 to ) {
	to.y *= untileClear.z;
	float l = length( to );
	return vec3( to / l, l * 0.5 );
}
/** Which way leads in from the nearest walls of a cell, and how far off those are, with the corners rounded and without. Its walls are those from one place in the list to another. */
vec4 untileInset( vec2 p, int from, int to ) {
	float least = 9.0;
	for ( int i = from; i < to; i ++ ) least = min( least, untileWall[ i ].z - dot( p, untileWall[ i ].xy ) );
	float sum = 0.0;
	vec2 way = vec2( 0.0 );
	for ( int i = from; i < to; i ++ ) {
		float k = exp( ( least - untileWall[ i ].z + dot( p, untileWall[ i ].xy ) ) / untileSet.z );
		sum += k;
		way -= untileWall[ i ].xy * k;
	}
	return vec4( way / sum, least - untileSet.z * log( sum ), least );
}
/** How far it is from a point of a cell to where its walls, or lines so far in from them, are met. */
float untileReach( vec2 p, vec2 way, float inset, int from, int to ) {
	float far = 9.0;
	for ( int i = from; i < to; i ++ ) {
		float f = dot( untileWall[ i ].xy, way );
		if ( f > 1e-3 ) far = min( far, ( untileWall[ i ].z - inset - dot( p, untileWall[ i ].xy ) ) / f );
	}
	return max( far, 0.0 );
}
/** How much of a way lies along each of four: to the right, up to the right, up, and up to the left. */
vec4 untileTurn( vec2 way ) {
	return vec4( way.x, ( way.x + way.y ) * 0.70710678, way.y, ( way.y - way.x ) * 0.70710678 );
}
/** How far it is to there in each of these four ways and the four opposite ones, if nothing before was nearer. */
void untileAround( vec2 p, float inset, int from, int to, inout vec4 first, inout vec4 last ) {
	for ( int i = from; i < to; i ++ ) {
		vec4 f = untileTurn( untileWall[ i ].xy );
		vec4 far = ( untileWall[ i ].z - inset - dot( p, untileWall[ i ].xy ) ) / f;
		first = min( first, mix( vec4( 9.0 ), far, greaterThan( f, vec4( 1e-3 ) ) ) );
		last = min( last, mix( vec4( 9.0 ), - far, lessThan( f, vec4( - 1e-3 ) ) ) );
	}
}
/** The point of the tile that lies at another once it has strayed. */
vec2 untileFound( vec2 p, vec2 want, float level ) {
	vec2 best = p;
	float least = 9.0;
	for ( int i = 0; i < 6; i ++ ) {
		vec2 off = want - p - untileStray( p, level );
		float d = dot( off, off );
		if ( d < least ) {
			least = d;
			best = p;
		}
		if ( d < 4e-9 ) break;
		p += off * 0.7;
	}
	return best;
}
/** Puts the walls that a cell has on the tile in the list, and says where they end. */
int untileBuilt( ivec2 place ) {
	for ( int i = 0; i < 12; i ++ ) {
		vec4 wall = untileSite( place, 4 + i );
		if ( wall.w < 0.5 ) return 24 + i;
		untileWall[ 24 + i ] = wall.xyz;
	}
	return 36;
}
/**
 * Every place of the grid takes its cell from the patch that it lies in, and each point belongs to the nearest
 * middle, as on the tile itself. Where the cell of a neighbour comes from elsewhere the line between the two
 * runs differently. Such a cell shows the face of one that is large enough, and the joint and the worn edge
 * along its sides are taken from as near as that has any.
 */
void untileCell( vec2 uv ) {
	vec2 n = untileClear.xy;
	vec2 tall = vec2( 1.0, untileClear.z );
	ivec2 a, b, c;
	vec3 w;
	untileNear( uv, a, b, c, w );
	vec2 sa = untileShift( a );
	vec2 sb = untileShift( b );
	vec2 sc = untileShift( c );
	float most = max( w.x, max( w.y, w.z ) );
	vec2 mine = most == w.x ? sa : most == w.y ? sb : sc;
	sa += uv;
	sb += uv;
	sc += uv;
	untileA = untileB = untileC = untileD = uv + mine;
	float unit = untilePatch.x / n.x;
	// Well inside a patch everything is as on the tile.
	if ( most * 2.0 - 1.0 + min( w.x, min( w.y, w.z ) ) > 10.0 * unit ) return;
	// Where on the grid the point lies. Lines stray as they do in its patch, and near the next one pass smoothly
	// to what they do there.
	w = max( w - most + 1.6 * unit, 0.0 );
	w /= w.x + w.y + w.z;
	vec2 at = ( uv + untileStray( sa, 0.0 ) * w.x + untileStray( sb, 0.0 ) * w.y + untileStray( sc, 0.0 ) * w.z ) * n;
	// The cell that it is in. The place where the point lies comes first, and then whichever can have a nearer one.
	ivec2 home = ivec2( floor( at ) );
	ivec2 id = ivec2( 0 );
	ivec2 place;
	vec2 by, next;
	vec2 own;
	float least = 99.0;
	for ( int i = 0; i < 15; i ++ ) {
		int k = ( i + 7 ) % 15;
		ivec2 q = home + ivec2( k % 5 - 2, k / 5 - 1 );
		vec2 gap = max( max( vec2( q ) + untileSpan.xy - at, at - vec2( q ) - untileSpan.zw ), 0.0 ) * tall;
		if ( dot( gap, gap ) >= least ) continue;
		ivec2 its = untileHome( q );
		if ( i == 0 || its != id ) next = untileShift( its );
		id = its;
		vec2 site = vec2( q ) + untileSite( untilePlace( q, next ), 0 ).xy;
		vec2 to = ( site - at ) * tall;
		if ( dot( to, to ) >= least ) continue;
		least = dot( to, to );
		place = q;
		own = site;
		by = next;
	}
	untileA = untileB = untileC = untileD = uv + by;
	// Its walls, first those towards the eight places next to it, one after the other round it.
	int walls = 0;
	bool same = true;
	for ( int k = 0; k < 8; k ++ ) {
		ivec2 q = place + ivec2( k < 2 || k > 6 ? 1 : k > 2 && k < 6 ? - 1 : 0, k > 0 && k < 4 ? 1 : k > 4 ? - 1 : 0 );
		ivec2 its = untileHome( q );
		if ( k == 0 || its != id ) next = untileShift( its );
		id = its;
		same = same && next == by;
		untileWall[ walls ++ ] = untileHalf( vec2( q ) + untileSite( untilePlace( q, next ), 0 ).xy - own );
	}
	vec4 first = vec4( 9.0 );
	vec4 last = vec4( 9.0 );
	untileAround( vec2( 0.0 ), 0.0, 0, walls, first, last );
	// Then any of the sixteen further out that still cuts a corner off.
	vec4 far = max( first, last );
	float reach = 3.0 * max( max( far.x, far.y ), max( far.z, far.w ) );
	for ( int i = 0; i < 16; i ++ ) {
		ivec2 q = ( i & 3 ) < 3 ? ivec2( 2, i & 3 ) : ivec2( 1, 2 );
		q = place + ( i < 4 ? q : i < 8 ? ivec2( - q.y, q.x ) : i < 12 ? - q : ivec2( q.y, - q.x ) );
		vec2 gap = max( max( vec2( q ) + untileSpan.xy - own, own - vec2( q ) - untileSpan.zw ), 0.0 ) * tall;
		if ( dot( gap, gap ) >= reach * reach ) continue;
		ivec2 its = untileHome( q );
		if ( its != id ) next = untileShift( its );
		id = its;
		vec3 wall = untileHalf( vec2( q ) + untileSite( untilePlace( q, next ), 0 ).xy - own );
		// It does not if it lies beyond the corner of two of the eight, one on either side of it.
		int k = ( i >> 2 ) * 2 + ( ( i & 3 ) > 0 ? 1 : 0 );
		bool cuts = true;
		for ( int j = 0; j < 2 && cuts; j ++ ) {
			vec3 s = untileWall[ ( k + 7 + j ) & 7 ];
			vec3 t = untileWall[ ( k + j ) & 7 ];
			float turn = s.x * t.y - s.y * t.x;
			vec2 part = vec2( wall.x * t.y - wall.y * t.x, s.x * wall.y - s.y * wall.x ) / max( turn, 1e-3 );
			cuts = turn < 1e-3 || min( part.x, part.y ) < 0.0 || part.x * s.z + part.y * t.z > wall.z - untileSet.z * 4.0;
		}
		if ( ! cuts ) continue;
		same = same && next == by;
		untileWall[ walls ++ ] = wall;
	}
	if ( same && by == mine && max( w.x, max( w.y, w.z ) ) > 0.999 ) return;
	vec2 p = ( at - own ) * tall;
	bool ball = untileSet.w > 0.5;
	float inset = untileInset( p, 0, walls ).z;
	// Its middle, which its point can lie far from.
	vec2 mid = vec2( 0.0 );
	if ( ! ball ) {
		untileAround( vec2( 0.0 ), 0.0, 8, walls, first, last );
		vec4 pull = first * first * first - last * last * last;
		mid = vec2( pull.x + ( pull.y - pull.w ) * 0.70710678, pull.z + ( pull.y + pull.w ) * 0.70710678 ) * 0.66667 / ( dot( first, first ) + dot( last, last ) );
	}
	float r = distance( p, mid );
	vec2 way = r > 1e-5 ? ( p - mid ) / r : vec2( 1.0, 0.0 );
	// How far the cell reaches eight ways. If that is just as far as on the tile, it can stay as it is there.
	ivec2 from = untilePlace( place, by );
	vec4 cell = untileSite( from, 0 );
	bool stays = distance( mid, cell.zw ) < 2e-3;
	if ( stays ) {
		first = last = vec4( 9.0 );
		untileAround( mid, untileSite( from, 3 ).y, 0, walls, first, last );
		stays = all( lessThan( abs( max( first, 0.0 ) - untileSite( from, 1 ) ), vec4( 4e-3 ) ) ) && all( lessThan( abs( max( last, 0.0 ) - untileSite( from, 2 ) ), vec4( 4e-3 ) ) );
	}
	// Or else one is looked for whose face covers it, if need be a little larger than life. Of beads just what
	// is missing is from elsewhere.
	float grow = 1.0;
	vec2 off = by;
	int end = 24;
	if ( ball && ! stays ) {
		end = untileBuilt( from );
		stays = untileReach( vec2( 0.0 ), way, 0.0, 24, end ) >= r;
	}
	if ( ! stays ) {
		if ( ball ) {
			vec4 turn = untileTurn( way );
			first = ( turn - 0.7 ) * r * 3.5;
			last = ( - turn - 0.7 ) * r * 3.5;
		} else {
			first = last = vec4( 9.0 );
			untileAround( mid, untileSet.x * n.x, 0, walls, first, last );
		}
		first = max( first, 0.0 );
		last = max( last, 0.0 );
		grow = 9.0;
		for ( int q = 0; q < 12 && grow > 1.1; q ++ ) {
			vec2 other = q == 0 ? by : untileShift( place * 3 + ivec2( q * 53, q * 19 ) );
			ivec2 there = untilePlace( place, other );
			vec4 x = max( first / max( untileSite( there, 1 ), 0.02 ), last / max( untileSite( there, 2 ), 0.02 ) );
			float need = max( max( x.x, x.y ), max( x.z, x.w ) );
			if ( need > grow * 0.97 ) continue;
			grow = need;
			off = other;
			from = there;
		}
		grow = ball ? 1.0 : max( grow, 1.0 );
		cell = untileSite( from, 0 );
	}
	// Where the point lies on the tile.
	vec2 start = uv + off + ( cell.xy + vec2( place ) - own ) / n;
	// How far in the edge ends and the face begins. Small cells have a smaller edge.
	vec3 room = untileSite( from, 3 ).xyz;
	float outer = ball ? room.x : min( room.x, max( untileInset( mid, 0, walls ).z * 0.6, 0.02 ) );
	vec2 edge = untileSet.xy * n.x * min( 1.0, outer / ( untileSet.y * n.x ) );
	float f = ball ? 1.0 : smoothstep( edge.x, edge.y, inset );
	untileW = vec4( f, 1.0 - f, 0.0, 0.0 );
	// Joints have to run where the lines between cells do, the more exactly the narrower they are. A face need
	// not bend as finely.
	float wide = max( log2( float( textureSize( untilePieces, 0 ).x ) / n.x ) - 1.0, 0.0 );
	float fine = clamp( wide + log2( edge.x * 8.0 ), 0.0, wide );
	if ( f < 1.0 || ! stays ) end = untileBuilt( from );
	if ( f > 0.0 ) {
		wide = mix( fine, wide, smoothstep( edge.y, edge.y + 0.25, inset ) );
		// A corner that is still not covered mirrors what lies next to it.
		float fold = stays ? 9.0 : untileReach( cell.zw, way, room.y, 24, end );
		vec2 to = start + ( cell.zw + way * ( fold - abs( r / grow - fold ) ) - p ) / tall / n;
		untileA = untileFound( to, to + untileStray( sa, wide ) * w.x + untileStray( sb, wide ) * w.y + untileStray( sc, wide ) * w.z, wide );
	}
	if ( f < 1.0 ) {
		// The edge comes from where the same way from the middle leads to one, and from as far in. Where a corner is
		// rounded off it may come from beyond the line, as far as the joint goes, but not from the next cell.
		vec2 rim = cell.zw + way * r * untileReach( cell.zw, way, 0.0, 24, end ) / max( untileReach( mid, way, 0.0, 0, walls ), 1e-3 );
		for ( int i = 0; i < 2; i ++ ) {
			vec4 to = untileInset( rim, 24, end );
			rim += to.xy * max( ( inset - to.z ) / max( dot( to.xy, to.xy ), 0.3 ), - ( to.w + room.z ) / max( length( to.xy ), 0.01 ) );
		}
		rim = start + ( rim - p ) / tall / n;
		untileB = untileFound( rim, rim + untileStray( sa, fine ) * w.x + untileStray( sb, fine ) * w.y + untileStray( sc, fine ) * w.z, fine );
	}
}
`,PIECES=smooth=>`
/** The map at a point of the tile. Of pieces that fit edge to edge it is twice as wide, and part 1 tells of further sides. */
vec4 untilePiece( vec2 p, float part ) {
	if ( untileClear.w > 0.0 ) p.x = ( min( fract( p.x ), 0.99999 ) + part ) * 0.5;
	return textureLod( untilePieces, p, 0.0 );
}
/**
 * How strong a claim a patch has to this point. Every edge that shows has to be the edge of a whole
 * piece, so the claim is the same all over a piece: how far inside its patch the middle of the piece
 * lies, and how high it lies in the heap. One that covers another has the stronger claim, or it could
 * go missing and leave its outline cut out of the one below. Bare ground gives way to pieces that lie
 * half across a join, and covers those further out. Pieces that lie apart show only if they belong to
 * their patch, the larger ones on top; where none does and there is no ground either, the claim is below 0.
 */
float untileClaim( vec2 uv, vec2 by, ivec2 id, float w, out float lit ) {
	vec2 from = uv + by;
	vec4 t = untilePiece( from, 0.0 );
	lit = 1.0;
	bool apart = untileGrid.z > 0.5;
	if ( t.z < 0.002 ) return ( apart ? 1.0 : untileGrid.y ) + 0.01 * w;
	vec2 mid = floor( t.xy * 255.0 + 0.5 ) / 256.0;
	mid = mix( mid, floor( mid * untileRows.xy + 0.5 ) / max( untileRows.xy, 1.0 ), step( 1.0, untileRows.xy ) );
	// Worked out so that it comes to the same number all over the piece.
	mid += floor( from - mid + 0.5 ) - by;
	ivec2 a, b, c;
	vec3 n;
	// A hair to one side, or a piece in the middle of its tile could lie on the very line between two patches, and go
	// to neither.
	untileNear( mid + vec2( 0.0013, 0.0007 ), a, b, c, n );
	float own = id == a ? n.x - max( n.y, n.z ) : id == b ? n.y - max( n.z, n.x ) : id == c ? n.z - max( n.x, n.y ) : - 1.0;
	if ( apart ) return own < 0.0 ? own - 0.01 : 2.0 + t.z + 0.01 * own;
	// What its height alone brings here, from outside its own patch, mostly shows deep down between the rest.
	lit = 1.0 - untileGrid.w * t.z * smoothstep( 0.1, 1.0, - own / max( untileGrid.x, 0.001 ) );
	return untileClear.w > 0.0 ? own : own + untileGrid.x * t.z;
}
/** A side of the piece at a point of the tile, as the map tells of it: which way it faces, and how far off it is. */
vec3 untileSide( vec2 from, vec2 told ) {
	float size = float( textureSize( untilePieces, 0 ).y );
	float a = ( told.y * 255.0 - 1.0 ) / 254.0 * 6.2831853;
	vec2 n = vec2( cos( a ), sin( a ) );
	float d = ( told.x * 255.0 - 1.0 ) / 254.0;
	// The map gives it from the middle of its own point.
	return vec3( n, max( d * d * untileClear.w - dot( from - ( floor( from * size ) + 0.5 ) / size, n ), 1e-5 ) );
}
/** How far the piece at a point of the tile goes on from there in one direction. */
float untileExtent( vec2 from, vec2 way ) {
	vec2 own = untilePiece( from, 0.0 ).xy;
	float far = 0.0;
	float step = untileClear.w;
	for ( int i = 0; i < 6; i ++ ) {
		if ( untilePiece( from + way * ( far + step ), 0.0 ).xy == own ) far += step;
		step *= 0.5;
	}
	// How much is left of it, its own side tells.
	vec2 last = from + way * far;
	vec3 side = untileSide( last, untilePiece( last, 0.0 ).zw );
	return far + min( side.z / max( dot( side.xy, way ), 0.3 ), step * 2.0 );
}
/**
 * Pieces that fit edge to edge each have half of the joint. Where a piece of another patch cuts one of them
 * short, the side that lies hidden under it, with its half of the joint, slides back to the cut.
 */
void untileJoin( vec2 uv, mat3x2 shift, ivec2 a, ivec2 b, ivec2 c ) {
	mat3x2 at = mat3x2( untileA, untileB, untileC );
	ivec2 id[ 3 ] = ivec2[ 3 ]( a, b, c );
	vec3 w = untileW.xyz;
	float past = 2.5 / float( textureSize( untilePieces, 0 ).y );
	float strip = untileSet.y;
	// Less than this is no piece, but a sliver.
	float least = untileClear.w * 0.22;
	float lit;
	vec3 own;
	mat3x4 near;
	mat3x4 next;
	// The middles of the three pieces, seen from here.
	mat3x2 mid;
	for ( int k = 0; k < 3; k ++ ) {
		own[ k ] = untileClaim( uv, shift[ k ], id[ k ], 0.0, lit );
		near[ k ] = untilePiece( at[ k ], 0.0 );
		next[ k ] = untilePiece( at[ k ], 1.0 );
		mid[ k ] = floor( near[ k ].xy * 255.0 + 0.5 ) / 256.0 - at[ k ];
		mid[ k ] -= floor( mid[ k ] + 0.5 );
	}
	for ( int k = 0; k < 3; k ++ ) {
		if ( w[ k ] < 0.002 ) continue;
		// The sides round about, its own and those of pieces that cover it: which way they lie, and how far off.
		vec3 line[ 9 ];
		int lines = 0;
		// The nearest of those that cover it.
		float cut = max( strip * 2.0, least );
		vec2 way = vec2( 0.0 );
		for ( int j = 0; j < 3; j ++ ) {
			if ( own[ j ] > own[ k ] ) {
				// Just inside that piece, where the line between the two is being smoothed.
				vec3 side = untileSide( at[ j ], near[ j ].zw );
				cut = - side.z;
				way = - side.xy;
				continue;
			}
			for ( int i = 0; i < 3; i ++ ) {
				vec2 told = i == 0 ? near[ j ].zw : i == 1 ? next[ j ].xy : next[ j ].zw;
				if ( told.x < 0.002 ) break;
				vec3 side = untileSide( at[ j ], told );
				if ( side.z >= max( strip * 2.0, least ) ) break;
				if ( j != k && untileClaim( uv + side.xy * ( side.z * 1.2 + past ), shift[ j ], id[ j ], 0.0, lit ) <= own[ k ] ) continue;
				line[ lines ++ ] = side;
				if ( j == k || side.z >= cut ) continue;
				cut = side.z;
				way = side.xy;
			}
		}
		if ( way == vec2( 0.0 ) ) continue;
		// Where little shows of a piece between that side and one across from it, the joint grows over it, until nothing is left.
		if ( untileClear.z > 0.0 && cut < least ) {
			float rest = least;
			for ( int i = 0; i < lines; i ++ ) {
				float facing = - dot( line[ i ].xy, way );
				if ( facing > 0.3 ) rest = min( rest, line[ i ].z / facing );
			}
			cut -= max( 0.0, least - cut - rest );
		}
		if ( cut >= untileSide( at[ k ], near[ k ].zw ).z ) continue;
		float m = w[ k ] > 0.9 ? 1.0 - smoothstep( strip, strip * 2.0, cut ) : 1.0;
		if ( m < 0.002 ) continue;
		// The side that the piece turns that way, seen from its middle, and how far it runs on to the left and right.
		vec2 to = at[ k ] + mid[ k ];
		to += way * untileExtent( to, way );
		vec2 face = untileSide( to - way * past * 0.4, untilePiece( to - way * past * 0.4, 0.0 ).zw ).xy;
		vec2 run = vec2( - face.y, face.x );
		float left = untileExtent( to - face * strip * 0.5, - run );
		float wide = max( left + untileExtent( to - face * strip * 0.5, run ), past );
		float u = cut < 0.0 && untileClear.z > 0.0
			// Grains from all along the middle of the joint are strewn over what is wider than that.
			? untileRandom( ivec2( floor( uv / past * 1.6 ) ), 43 ).x * wide
			: wide - abs( mod( dot( mid[ k ], vec2( way.y, - way.x ) ) + left, 2.0 * wide ) - wide );
		to += run * ( u - left ) - face * max( cut, 0.0 );
		vec4 there = untilePiece( to, 0.0 );
		float deep = untileSide( to, there.zw ).z;
		to += face * ( ( there.xy == near[ k ].xy ? deep : - deep ) - max( cut, 0.0 ) );
		if ( m < 1.0 ) {
			untileD = to;
			untileW[ k ] = w[ k ] * ( 1.0 - m );
			untileW.w = w[ k ] * m;
		} else if ( k == 0 ) untileA = to;
		else if ( k == 1 ) untileB = to;
		else untileC = to;
	}
}
/** Which way a piece leans in the patch that it belongs to. */
vec2 untileAskew( vec2 from, ivec2 id ) {
	vec4 t = untilePiece( from, 0.0 );
	id.x = untileRound( id.x, int( untileSteps.w ) );
	return t.z < 0.002 ? vec2( 0.0 ) : ( untileRandom( ivec2( t.xy * 255.0 + 0.5 ) + id * 256, 41 ) - 0.5 ) * 2.0 * untileSet.x;
}
void untileKeep( vec2 uv ) {
	ivec2 a, b, c;
	vec3 w;
	untileNear( uv, a, b, c, w );
	vec2 sa = untileShift( a );
	vec2 sb = untileShift( b );
	vec2 sc = untileShift( c );
	untileA = uv + sa;
	untileB = uv + sb;
	untileC = uv + sc;
	untileD = untileA;
	float near = max( w.x, max( w.y, w.z ) );
	if ( near * 2.0 - 1.0 + min( w.x, min( w.y, w.z ) ) > untileRows.w ) {
		untileW = vec4( step( near, w ), 0.0 );
		untileLit = 1.0;
		if ( untileSet.x > 0.0 ) untileTilt = untileW.x > 0.5 ? untileAskew( untileA, a ) : untileW.y > 0.5 ? untileAskew( untileB, b ) : untileAskew( untileC, c );
		return;
	}
	untileW = vec4( 0.0 );
	untileLit = 0.0;
	// Bare ground passes softly from one patch to the next, the higher one first, as loose things do.
	bool apart = untileGrid.z > 0.5;
	vec3 soil = vec3( 0.0 );
	vec3 rise = apart && untileMode.w > 0.5 ? vec3( untileHeight( untileA ), untileHeight( untileB ), untileHeight( untileC ) ) * untilePatch.w : vec3( 0.0 );
${smooth?`	// Seen from close to, the points of the map would show as steps along every edge, so four of them are weighed.
	// From afar it is asked at four places in the pixel, or thin leaves would turn into rows of dots.
	float size = float( textureSize( untilePieces, 0 ).y );
	bool fine = max( dot( untileDx, untileDx ), dot( untileDy, untileDy ) ) * size * size < 2.0;
	vec2 g = uv * size - 0.5;
	vec2 f = fract( g );
	for ( int i = 0; i < 4; i ++ ) {
		vec2 o = vec2( i & 1, i >> 1 );
		vec2 at = ( floor( g ) + o + 0.5 ) / size;
		vec2 k = mix( 1.0 - f, f, o );
		if ( ! fine ) {
			o = ( o - 0.5 ) * 0.5;
			at = uv + untileDx * ( o.x + o.y * 0.5 ) + untileDy * ( o.y - o.x * 0.5 );
			k = vec2( 0.5 );
		}
		{`:`	bool fine = false;
	for ( int i = 0; i < 1; i ++ ) {
		vec2 at = uv;
		vec2 k = vec2( 1.0 );
		if ( fine ) {`}
			ivec2 p, q, r;
			untileNear( at, p, q, r, w );
			w = p == a && q == b && r == c ? w : vec3( 1.0 / 3.0 );
		}
		vec3 lit;
		float x = untileClaim( at, sa, a, w.x, lit.x );
		float y = untileClaim( at, sb, b, w.y, lit.y );
		float z = untileClaim( at, sc, c, w.z, lit.z );
		vec4 own = x >= y && x >= z ? vec4( 1.0, 0.0, 0.0, 0.0 ) : y >= z ? vec4( 0.0, 1.0, 0.0, 0.0 ) : vec4( 0.0, 0.0, 1.0, 0.0 );
		float share = k.x * k.y;
		float most = max( x, max( y, z ) );
		if ( apart && most < 2.0 ) {
			own = vec4( 0.0 );
			untileLit += share;
			if ( most < 0.0 ) own.w = 1.0;
			else {
				vec3 b = vec3( x, y, z );
				b = mix( vec3( - 9.0 ), ( b - 1.0 ) * 300.0 + rise, step( 1.0, b ) );
				b = max( b - max( b.x, max( b.y, b.z ) ) + untilePatch.z, 0.0 );
				soil += b / ( b.x + b.y + b.z ) * share;
			}
		}
		untileW += own * share;
		untileLit += dot( lit, own.xyz ) * share;
	}
	// Ground from somewhere else in the tile goes where no piece belongs: from any place, for the rows that plants
	// stand in are no matter to the soil, unless it may not be shifted one way at all.
	if ( untileW.w > 0.0 ) {
		bool found = false;
		for ( int i = 1; i < 33 && ! found; i ++ ) {
			ivec2 id = ivec2( untileRound( a.x, int( untileSteps.w ) ), a.y ) + ivec2( i * 37, i * 11 );
			untileD = uv + untileRandom( id, 1 ) * step( - 0.5, untileSteps.xy );
			found = textureLod( untilePieces, untileD, 0.0 ).z < 0.002;
			if ( i < 17 || found ) continue;
			// If there is none that is clear of every piece, that close to one will do.
			vec2 e = vec2( 1.5, - 1.5 ) / float( textureSize( untilePieces, 0 ).y );
			found = max( max( textureLod( untilePieces, untileD + e.xx, 0.0 ).z, textureLod( untilePieces, untileD + e.yy, 0.0 ).z ), max( textureLod( untilePieces, untileD + e.xy, 0.0 ).z, textureLod( untilePieces, untileD + e.yx, 0.0 ).z ) ) < 0.499;
		}
		// Failing that, the widest bare spot there is, folded to and fro so that it covers any gap.
		float r = untileClear.z * 0.7;
		if ( ! found && r > 0.0 ) untileD = mix( untileD, untileClear.xy + abs( mod( uv, 4.0 * r ) - 2.0 * r ) - r, step( - 0.5, untileSteps.xy ) );
	}
	// Edges are a little sharper than the points of the map would have them.
	float open = soil.x + soil.y + soil.z;
	if ( fine ) {
		untileW = smoothstep( 0.3, 0.7, untileW ) + untileW * 0.001;
		soil *= open > 0.0 ? smoothstep( 0.3, 0.7, open ) / open + 0.001 : 0.0;
	}
	untileW.xyz += soil;
	untileW /= dot( untileW, vec4( 1.0 ) );
	if ( untileSet.x > 0.0 ) untileTilt = untileAskew( untileA, a ) * untileW.x + untileAskew( untileB, b ) * untileW.y + untileAskew( untileC, c ) * untileW.z;
	if ( untileClear.w > 0.0 ) untileJoin( uv, mat3x2( sa, sb, sc ), a, b, c );
}
`,LINES=(level,ink,slope)=>`
uniform sampler2D untileScale; // the colour that goes with each level, from the lowest on the left to the highest
uniform float untileFray; // how much the level jumps from one hair to the next
uniform vec4 untileLead;  // rounds that levels go through per tile going up; the level where the map is black, and how much more where it is white; its mean
uniform float untileGloss; // how much rougher a level is for each step up in its colour
vec3 untileMend = vec3( 0.0 ); // the colour that belongs here, less what there is of it in the patches
vec3 untileFit = vec3( 1.0, 0.0, 0.0 ); // how much of their own look the patches keep
float untileMatt = 0.0; // how much rougher it is here than in the patches

float untileMark( vec2 uv ) {
	vec2 t = ${level}.xy;
	return t.x + t.y / 256.0;
}
vec3 untileInk( float level, vec2 slope ) {
	return ${ink}.rgb;
}
/** Where in its round a point of the tile is, as a direction. */
vec2 untileTurn( vec2 uv ) {
	return ${level}.xy * 2.0 - 1.0;
}
float untileAngle( vec2 way ) {
	return atan( way.y, way.x ) / 6.2831853;
}
/** How far up a row of patches is taken from: whole rounds, and a little more or less, which is told by itself as well. */
vec2 untileRise( int row ) {
	float n = abs( untileLead.x );
	float more = 0.7 * untileNoise( vec2( float( row ) / 3.0, 0.5 ), 0 ) - 0.35;
	if ( untileGrid.y > 0.5 ) more = 0.0;
	return vec2( ( floor( untileRandom( ivec2( 7, row ), 8 ).x * n ) + more ) / n, more * sign( untileLead.x ) );
}
/**
 * The level passes smoothly from that of one patch to that of the next, so stripes fork and bands run on. What
 * shows is the patch that has the right colour for it, and if none has, the nearest one with the difference made up.
 */
void untileLine( vec2 uv ) {
	bool forks = untileGrid.y > 0.5;
	uv = untileWander( uv );
	ivec2 a, b, c;
	vec3 w;
	untileNear( uv, a, b, c, w );
	vec2 sa = untileShift( a );
	vec2 sb = untileShift( b );
	vec2 sc = untileShift( c );
	vec3 more = vec3( 0.0 );
	if ( untileLead.x != 0.0 ) {
		// Bands would slant if patches side by side were taken from different heights.
		vec2 x = untileRise( a.y );
		vec2 y = untileRise( b.y );
		vec2 z = untileRise( c.y );
		sa.y = x.x;
		sb.y = y.x;
		sc.y = z.x;
		more = vec3( x.y, y.y, z.y );
	}
	untileA = uv + sa;
	untileB = uv + sb;
	untileC = uv + sc;
	untileD = untileA;
	vec3 k = w * w / dot( w, w );
	vec3 own;
	float want;
	if ( forks ) {
		// Bands that fork have no level that could be averaged, but directions can be.
		mat3x2 way = mat3x2( untileTurn( untileA ), untileTurn( untileB ), untileTurn( untileC ) );
		own = vec3( untileAngle( way[ 0 ] ), untileAngle( way[ 1 ] ), untileAngle( way[ 2 ] ) );
		want = untileAngle( way * k );
	} else {
		own = vec3( untileMark( untileA ), untileMark( untileB ), untileMark( untileC ) );
		// An average of patches strays less than each of them does. That is put back, or rare markings would go missing.
		want = untileLead.w + dot( k, own - untileLead.w ) / length( k );
	}
	float base = untileLead.x * uv.y + untileLead.y;
	want = base + dot( w, more ) + want * untileLead.z;
	own = base + more + own * untileLead.z;
	if ( untileLead.x == 0.0 ) {
		want = clamp( want, 0.0, 1.0 );
		own = clamp( own, 0.0, 1.0 );
	}
	vec2 slope = ${slope};
	// Where a round starts anew, the level goes back by one.
	if ( forks ) slope -= floor( slope + 0.5 );
	vec3 ink = untileInk( want, slope );
	mat3 inks = mat3( untileInk( own.x, slope ), untileInk( own.y, slope ), untileInk( own.z, slope ) );
	vec3 off;
	for ( int i = 0; i < 3; i ++ ) {
		// An edge that a patch has of its own is out of place wherever the level should be another, and edges are frayed.
		float here = own[ i ];
		float far = abs( want - here );
		if ( untileLead.x != 0.0 ) far = abs( fract( want - here + 0.5 ) - 0.5 );
		float edge = distance( sqrt( untileInk( here - untileFray, slope ) ), sqrt( untileInk( here + untileFray, slope ) ) );
		off[ i ] = max( distance( sqrt( ink ), sqrt( inks[ i ] ) ), edge * smoothstep( 0.2, 1.0, far / untileFray ) );
	}
	// Where only the colour goes by the level, none of them has to fit, and each can pass gently into the next.
	untileW = vec4( untileGrid.z > 0.5 ? w : w - off * 2.0, 0.0 );
	untileWeigh( untileMode.w > 0.5 ? vec3( untileHeight( untileA ), untileHeight( untileB ), untileHeight( untileC ) ) : vec3( 0.0 ) );
	// What a patch has of its own beside the colour of its level is the better part of it, unless the level is another.
	// Then it may be half an edge.
	untileFit = untileW.xyz * ( untileGrid.x > 0.5 ? vec3( 1.0 ) : 1.0 - 0.8 * smoothstep( 0.05, 0.4, off ) );
	untileMend = ink - inks * untileFit;
	if ( untileGloss != 0.0 ) untileMatt = untileGloss / 3.0 * ( dot( sqrt( ink ), vec3( 1.0 ) ) - dot( vec3( 1.0 ) * mat3( sqrt( inks[ 0 ] ), sqrt( inks[ 1 ] ), sqrt( inks[ 2 ] ) ), untileW.xyz ) );
}
`,START=({pieces,sites,scale})=>`
void untileStart( vec2 uv ) {
	untileA = untileB = untileC = untileD = uv;
	untileW = vec4( 1.0, 0.0, 0.0, 0.0 );
	int way = int( untileMode.x + 0.5 );
	if ( way == 2 ) untileSlide( uv );
	else if ( way == 3 ) untileSwap( uv );
${pieces?`	else if ( way == 5 ) untileKeep( uv );
`:""}${sites?`	else if ( way == 6 ) untileCell( uv );
`:""}${scale?`	else if ( way == 7 ) untileLine( uv );
`:""}	else if ( way != 4 && way != 0 ) {
		untileFree( uv );
		untileWeigh( untileMode.w > 0.5 ? vec3( untileHeight( untileA ), untileHeight( untileB ), untileHeight( untileC ) ) : vec3( 0.0 ) );
	}
}
`,PICK=(at,mean)=>`
vec4 untileRead( sampler2D t ) {
	vec4 c = vec4( 0.0 );
	vec4 low = vec4( 1.0 );
	vec4 high = vec4( 0.0 );
${[..."ABCD"].map((p,i)=>`	if ( untileW.${"xyzw"[i]} > 0.002 ) {
		vec4 q = ${at(`untile${p}`)};
		c += q * untileW.${"xyzw"[i]};
		low = min( low, q );
		high = max( high, q );
	}
`).join("")}	// An average of two patches is flatter than either, so the contrast is put back, but never beyond what they have.
	float k = dot( untileW, untileW );
	if ( k < 0.98 ) {
		vec4 m = ${mean};
		c = clamp( m + ( c - m ) / mix( 1.0, sqrt( k ), untileFlat ), low, max( low, high ) );
	}
	return c;
}
`,INKED=`
/** The colour map: as untileRead, but lines that have been led on show in their new place. */
vec4 untileInked( sampler2D t ) {
	if ( untileMode.x != 7.0 ) return untileRead( t );
	vec3 c = untileMend;
	if ( untileFit.x > 0.002 ) c += textureGrad( t, untileA, untileDx, untileDy ).rgb * untileFit.x;
	if ( untileFit.y > 0.002 ) c += textureGrad( t, untileB, untileDx, untileDy ).rgb * untileFit.y;
	if ( untileFit.z > 0.002 ) c += textureGrad( t, untileC, untileDx, untileDy ).rgb * untileFit.z;
	return vec4( max( c, 0.0 ), 1.0 );
}
`;var MODES={free:1,rows:2,units:3,still:4,pieces:5,cells:6,lines:7},SHAPES=["grid","herringbone","basket","chevron","hex","octagon","fish","ogee","pinwheel"];function lengths(strips,usual,play,units){let data=new Float32Array(strips.length*LENGTHS*FITS*4);return strips.forEach((strip,s)=>{let all=strip.flatMap(v=>[v,v+1,v+2]);for(let b=0;b<LENGTHS;b++){let long=usual*(1+play*((2*b+1)/LENGTHS-1)),want=units?Math.max(1,Math.round(long*units))/units:long,off=(from,to)=>to-from<.001?1/0:Math.abs(Math.log((to-from)/want)),fits=strip.map(from=>[from,all.reduce((a,v)=>off(from,v)<off(from,a)?v:a,from+1)]).sort((x,y)=>off(...x)-off(...y)),good=fits.filter(f=>off(...f)<off(...fits[0])+(units?.001:.08));for(let k=0;k<FITS;k++)data.set(good[good.length>FITS?Math.floor(k*good.length/FITS):k%good.length],((s*LENGTHS+b)*FITS+k)*4)}}),table(data,FITS,strips.length*LENGTHS)}function dealt({size,of:[nx,ny,nz],to}){let all=to.length/2,data=new Float32Array(all*4);for(let i=0;i<all;i++){let n=parseInt(to.slice(i*2,i*2+2),36);data.set([(n%nx+.5)/nx,(Math.floor(n/nx)%ny+.5)/ny,(Math.floor(n/nx/ny)+.5)/nz],i*4)}return table(data,size[0],all/size[0])}var softness=sites=>Math.max(sites.soft??0,.002);function corners(walls){let shape=[[-9,-9],[9,-9],[9,9],[-9,9]];for(let[p,q,l]of walls){let out=v=>v[0]*p+v[1]*q-l;shape=shape.flatMap((v,i)=>{let w=shape[(i+1)%shape.length],[a,b]=[out(v),out(w)],cut=a*b<0?[[v[0]+(w[0]-v[0])*a/(a-b),v[1]+(w[1]-v[1])*a/(a-b)]]:[];return a<=0?[v,...cut]:cut})}return shape}function cellTable(sites,joint){let{at,tall,stray,edge,round}=sites,[across,up]=sites.grid,soft=softness(sites),parts=16,data=new Float32Array(across*up*parts*4),turn=(v,n)=>(v%n+n)%n,point=(x,y)=>[0,1].map(k=>at[(turn(y,up)*across+turn(x,across))*2+k]),ways=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4),Math.sin(i*Math.PI/4)]);for(let y=0;y<up;y++)for(let x=0;x<across;x++){let own=point(x,y),sides=[];for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){if(!i&&!j)continue;let[a,b]=point(x+i,y+j),[u,v]=[i+a-own[0],(j+b-own[1])*tall],l=Math.hypot(u,v);sides.push([u/l,v/l,l/2])}let reach=([a,b],[u,v],inset)=>Math.max(0,sides.reduce((far2,[p,q,l])=>p*u+q*v>.001?Math.min(far2,(l-inset-a*p-b*q)/(p*u+q*v)):far2,9)),mid=[0,0];if(!round){let far2=ways.map(w=>reach([0,0],w,0)),area=far2.reduce((s,r)=>s+r*r,0);mid=[0,1].map(k=>ways.reduce((s,w,i)=>s+w[k]*far2[i]**3,0)*.66667/area)}let off=sides.map(([p,q,l])=>l-mid[0]*p-mid[1]*q),least=Math.min(...off),deep=Math.max(.05,least-soft*Math.log(off.reduce((s,v)=>s+Math.exp((least-v)/soft),0)))*.6,face=round?0:Math.min(deep,(edge[1]+stray*.15)*across),far=ways.map(w=>reach(mid,w,face)),shape=corners(sides),miss=([p,q,l])=>Math.min(...shape.map(v=>l-p*v[0]-q*v[1])),walls=sides.map(v=>[...v,miss(v)]).filter(v=>v[3]<1e-4+soft*5).sort((a,b)=>a[3]-b[3]).map(v=>[v[0],v[1],v[2],1]).slice(0,parts-4);[[...own,...mid],far.slice(0,4),far.slice(4),[deep,face,joint*across*.35,0],...walls].forEach((v,part)=>data.set(v,((part*up+y)*across+x)*4))}return table(data,across,up*parts)}function table(data,across,up){let t=new DataTexture(data,across,up,RGBAFormat,FloatType);return t.needsUpdate=!0,t}function renew(uniform,of,make){uniform.of!==of&&(uniform.value?.dispose(),uniform.of=of,uniform.value=of&&make())}var common=(a,b)=>b?common(b,a%b):a;function stride(n){for(let m=Math.max(2,Math.round(n*.382));m<n-1;m++)if(common(m,n)===1)return m;return 1}function write(u,s,on,height){let around=s.around??0,whole=perTile=>around?Math.max(1,Math.round(perTile*around))/around:perTile,way=s.way??"free",per=1/(s.patch??.7),soft=s.soft??.3,set=s.set??[0],drift=.37,lift=s.lift??.3,edges=s.edges??[];u.untilePatch.value.set(whole(per),per,.04+soft*soft*2.2,height?lift*3:0),u.untileSteps.value.set(s.steps?.[0]??0,s.steps?.[1]??0,s.lean??0,around?Math.round(whole(per)*around):0);let deal=way==="units"&&s.deal||null;way==="units"?u.untileRows.value.set(...deal?.size??[0,0],0,0):u.untileRows.value.set(s.strips??1,s.units??0,s.units>0?s.run??0:0,s.keep?0:set.length),u.untileEdges.value.forEach((v,i)=>v.set(...[0,1,2,3].map(k=>edges[i*4+k]??1))),u.untileFlat.value=way==="lines"||s.apart?0:s.steps?.[0]||s.steps?.[1]?.2:1;let groups=Math.round((s.strips??1)/set.length);u.untileGrid.value.set(way==="rows"?stride(groups):Math.max(0,SHAPES.indexOf(s.shape)),s.count?.[0]??1,s.count?.[1]??1,Math.min(48,edges.length));let reach=s.reach??.03;if(way==="pieces"){let near=Math.min(.45,4*reach*per),high=Math.min(2*near,.5-near);u.untileGrid.value.set(high,near*-.5,s.apart?1:0,s.fitted?0:.5);let[across,up]=s.places??[0,0];u.untileRows.value.set(across*2,up*2,0,s.fitted?6*reach*per:3*reach*per+(s.apart?.4:high*.5)),s.fitted?u.untileClear.value.set(0,0,s.joint??0,reach):u.untileClear.value.set(...s.clear??[0,0,0],0)}if(way==="lines"){let{run=0,from=0,span=1,mean=.5,fray=0,smooth=!1,forks=!1,flat=!1,gloss=0}=s.lines??{};u.untileFray.value=Math.max(1e-4,fray),u.untileLead.value.set(run,from,span,mean),u.untileGloss.value=gloss,u.untileGrid.value.set(smooth?1:0,forks?1:0,flat?1:0,0)}let sites=way==="cells"&&s.sites||null;sites&&u.untileClear.value.set(...sites.grid,sites.tall,sites.stray),renew(u.untileSites,sites,()=>{let at=[0,1].map(k=>sites.at.filter((_,i)=>i%2===k).sort((a,b)=>a-b));return u.untileSpan.value.set(at[0][0],at[1][0],at[0].at(-1),at[1].at(-1)),cellTable(sites,s.joint??0)}),sites?u.untileSet.value.set(...sites.edge,softness(sites),sites.round?1:0):way==="pieces"?u.untileSet.value.set(s.tilt??0,s.rim??reach*.15,0,0):u.untileSet.value.set(set[0]??0,set[1]??0,set[2]??0,set[3]??0),u.untileEase.value=Math.max(1,Math.round(1.5/reach));let joints=way==="rows"&&s.joints||null,each=joints?joints.reduce((a,l)=>a+l.length,0)/joints.length:0,usual=Math.min(1,Math.max(.4,2/each)),closed=joints&&around&&!s.upright?Math.max(1,Math.round(around/usual)):0,long=joints?closed?around/closed:usual:0,places=joints&&s.units>0?s.units:0,play=Math.min(.5,each*.12,places?.4*LENGTHS/(long*places):1);u.untileJoint.value.set(long,play,closed,way==="rows"||way==="lines"||way==="free"?s.wave??0:0),renew(u.untileJoints,joints??deal?.to??null,()=>deal?dealt(deal):lengths(joints,long,play+(places?1/(long*places):0),places)),u.untileMode.value.set(on?MODES[way]??1:0,s.upright?1:0,around,height&&lift>0?1:0),u.untileTone.value.set((s.tone??.25)*.4,whole(drift),drift,around?Math.round(whole(drift)*around):0)}export{CELLS,COMMON,FITS,INKED,LINES,PICK,PIECES,START,write};
