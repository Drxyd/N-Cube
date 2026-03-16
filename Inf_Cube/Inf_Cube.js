var w = window.innerWidth;
var h = window.innerHeight;

let dimension = 3;
let points = [];
let codes = [];
let size = 120;

// Dummy var - will be useful to represent things like zoom, viewing angles etc
let cameraPosition = new Array(dimension).fill(0);
cameraPosition[dimension - 1] = 12;
let cameraOrientation = 0.1 * (Math.PI / 180);
let imagePlane = new Array(dimension).fill(0);
imagePlane[dimension - 1] = cameraPosition[dimension - 1] - 1;
let cubeRotation = 0.1 * (Math.PI / 180);

function setup() {
  createCanvas(w, h);
  
  codes = GenerateBinary(dimension, "", 0);
  for (let i = 0; i < codes.length; i++)
    points[i] = String2Vector(codes[i]);

  rotationSlider = createSlider(-Math.PI / 2, Math.PI / 2, 0, Math.PI/10000);
  rotationSlider.position(10, 10);
  rotationSlider.style('width', '400px');

  dimensionSlider = createSlider(0, 8, 3, 1);
  dimensionSlider.position(10, 40);
  dimensionSlider.style('width', '400px');

  planeSlider = createSlider(3.5, 30, 12, 0.01);
  planeSlider.position(10, 70);
  planeSlider.style('width', '400px');
}

function draw() {
  background(255);
  translate(width / 2, height / 2);

  if(dimensionSlider.value() != dimension || planeSlider.value() != cameraPosition[dimension - 1] || cubeRotation != rotationSlider.value())
  {
    points.length = 0; // clear the array to avoid ref errors
    dimension = dimensionSlider.value();

    codes = GenerateBinary(dimension, "", 0);
    qualities = GenerateQ(dimension, "", 0);

    for (let i = 0; i < codes.length; i++)
      points[i] = String2Vector(codes[i]);

    cameraPosition = new Array(dimension).fill(0);
    cameraPosition[dimension - 1] = planeSlider.value();
    imagePlane = new Array(dimension).fill(0);
    imagePlane[dimension - 1] = cameraPosition[dimension - 1] - 1;

    cubeRotation = rotationSlider.value();
    rotation = RotationMatrix(dimension, cubeRotation);
    points = points.map(coordinates => MatrixVectorProduct(rotation, coordinates));
  }

  

  //print("Points: " + points);
  let projectedPoints = points.map( coordinate => PerspectiveProjection( coordinate, dimension ) );
  //print("Projected points: " + projectedPoints);

  Render(projectedPoints, qualities);

  //cubeRotation += 0.0005;
}

function Render(points, q)
{
  stroke(0);
  strokeWeight(16);
  point(0, 0);
  
  stroke(0);
  strokeWeight(4);
  for (let i = 0; i < points.length; i++)
  {
    x = points[i][0] * size;
    y = points[i][1] * size;
    point(x, y);
  }
  strokeWeight(0);

  fill(0);
  textSize(16);
  text(`Rotation ${rotationSlider.value()}`, 440 - width / 2, 25 - height / 2);
  text(`Dimension ${dimensionSlider.value()}`, 440 - width / 2, 55 - height / 2);
  text(`Focal length ${planeSlider.value()}`, 440 - width / 2, 85 - height / 2);
  for (let i = 0; i < points.length; i++)
  {
    x = points[i][0] * size;
    y = points[i][1] * size;
    textSize(8);
    text(q[i], x + 10, y);
  }

  strokeWeight(0.5);
  for (let i = 0; i < codes.length; i ++)
    for (let j = 0; j < codes.length; j ++)
    {
      if (HammingDistance(codes[i], codes[j]) == 1)
      {
        xi = points[i][0] * size;
        yi = points[i][1] * size;
        xj = points[j][0] * size;
        yj = points[j][1] * size;
        line(xi, yi, xj, yj);
      }
    }
}

// Function to generate all binary strings
function GenerateBinary(n, acc, i)
{
  if (i == n)
    return acc;

  return [GenerateBinary(n, acc + "1", i + 1)].concat([ GenerateBinary(n, acc + "0", i + 1)]).flat();
  
}

function GenerateQ(n, acc, i)
{
  if (i == n)
    return acc;

  return [GenerateQ(n, acc + ` +${i + 1} `, i + 1)].concat([ GenerateQ(n, acc + ` -${i + 1} `, i + 1)]).flat();
}

// Counts the number of places where 2 code words differ (hamming distance)
function HammingDistance(x, y)
{
  let x_ = x.split("");
  let y_ = y.split("");

  let difference = 0;

  for (let i = 0; i < x_.length; i++)
    if (x_[i] != y_[i])
      difference ++
  
  return difference;
}

// Function to convert binary strings to vectors
function String2Vector(str)
{
  let spl = str.split("")

  let ints = new Array(spl.length).fill(0);
  for(let i = 0; i < spl.length; i++)
    ints[i] = parseInt(spl[i]) == 0? -1 : 1;

  return ints;
}

// function that projects points into d - 1 subspace
function PerspectiveProjection(coordinate, n) // rewrite this to project down some number m < n dimensions (recurse until m=0)
{
  if (n == 2) return coordinate;

  relativeCoordinates = VectorAdd(coordinate, cameraPosition, true);
  rotated = MatrixVectorProduct(RotationMatrix(n, cameraOrientation), relativeCoordinates);

  projected = new Array(n - 1).fill(0);

  for (let i = 0; i < n - 1; i++)
    projected[i] = (imagePlane[n-1] / rotated[n - 1]) * rotated[i] + imagePlane[i];

  print(`Projected coordinate from (${coordinate}) to (${projected})`);

  return projected;
}

// Function to generate rotation matrix.
function RotationMatrix(dimension, rotation)
{
  ACC = IdentityMatrix(dimension);

  // FYI: These rotation matrices are square and based on Euler angles
  for(let row = 0; row < dimension - 1; row ++)
    for(let column = row + 1; column < dimension; column ++)
    {
      index = [ [row, row], [row, column], [column, row], [column, column] ];
      planarRotationMatrix = IdentityMatrix(dimension);

      for(let entry = 0; entry < 4; entry ++)
        planarRotationMatrix [index[entry][0]] [index[entry][1]] = RotationPlane(index[entry], dimension, rotation);

      ACC = MatrixProduct(ACC, planarRotationMatrix);
    }

  return ACC;
}

// Function that populates the rotation matrix with the appropriate values
function RotationPlane(t, n, r)
{
  let l = (t[0] - t[1]);
  if (l == 0)
    return Math.cos(r);
  else if (l > 0 && l % 2 != 0 || l < 0 && l % 2 == 0)
    return - Math.sin(r);
  else
    return Math.sin(r);
}

// Function that creates an n x n identity matrix
function IdentityMatrix(n)
{
  id = Array.from( {length: n}, () => new Array(n).fill(0));
  for(let i = 0; i < n; i++)
  {
    for(let j = 0; j < n; j++)
      if (i == j) id[i][j] = 1;
  }
  return id;
}

// Function that multiplies a matrix by a matrix
function MatrixProduct(L, R)
{
  let columnsL = L.length;
  let rowsL = L[0].length;
  let columnsR = R.length;
  let rowsR = R[0].length;

  if (columnsL != rowsR)
  {
    console.error("The numbers of columns in L must match the number of rows in R");
    return null;
  }

  result = Create2dArray(rows=rowsR, columns=columnsL);

  for (let rowInL = 0; rowInL < rowsL; rowInL ++)
  {
    for (let columnInR = 0; columnInR < columnsR; columnInR ++)
    {
      let accumulator = 0;
      
      for (let shift = 0; shift < rowsL; shift ++)
        accumulator += L[rowInL][shift] * R[shift][columnInR];

      result[rowInL][columnInR] = accumulator;
    }
  }
  return result;
}

// Function that multiples a vector by a matrix
function MatrixVectorProduct(A, x) 
{
  let columnsA = A.length;
  let rowsA = A[0].length;
  let dimensionB = x.length;

  if (rowsA !== dimensionB) {
    console.error("The dimension of rows in A must match the dimension of B");
    return null;
  }

  if (rowsA != columnsA)
    print("A is not a square matrix");

  result = [];
  for (let i = 0; i < rowsA; i++) 
  {
    let accumulator = 0;
    
    for (let j = 0; j < columnsA; j++)
      accumulator += A[i][j] * x[j];

    result[i] = accumulator;
  }
  return result;
}

// Function that creates a 2D array/matrix
function Create2dArray(rows, columns) 
{ 
  return [...Array(rows).keys()].map(i => Array(columns)) // How to create arrays of arbitrary dimension? Just compose maps 
}

// Function that adds/subtracts vectors
function VectorAdd(x, y, subtract=false)
{
  result = [];
  for(let i = 0; i < x.length; i++)
  {
    sign = subtract? -1 : 1;
    result[i] = x[i] + sign * y[i];
  }

  return result;
}