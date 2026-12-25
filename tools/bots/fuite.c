// Itération de valeur : le poursuivant est récompensé d'attraper vite, la proie de durer. V[c][e] = temps avant la prise (en pas), avec erreurs au hasard.
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
int NG,NE,N;float*X,*Y;int*st,*mv;
int main(int c,char**v){FILE*f=fopen(v[1],"r");float eps=c>3?atof(v[3]):.12,epc=c>6?atof(v[6]):eps,hor=c>4?atof(v[4]):12;int sweeps=c>5?atoi(v[5]):260;
 fscanf(f,"%d %d",&NG,&NE);int cap=NG+NE*24;X=malloc(4*cap);Y=malloc(4*cap);int**M=calloc(cap,sizeof(int*)),*nm=calloc(cap,4),*E0=malloc(4*NE);int**G=calloc(NG,sizeof(int*)),*ng=calloc(NG,4);
 for(int i=0;i<NG;i++){int n;fscanf(f,"%f %f %d",X+i,Y+i,&n);G[i]=malloc(4*(n+NE));ng[i]=n;for(int k=0;k<n;k++)fscanf(f,"%d",&G[i][k]);}
 N=NG;for(int e=0;e<NE;e++){int a,b,k;fscanf(f,"%d %d %d",&a,&b,&k);E0[e]=N;G[a][ng[a]++]=N;for(int j=0;j<k;j++){fscanf(f,"%f %f",X+N,Y+N);M[N]=malloc(4);nm[N]=1;M[N][0]=j<k-1?N+1:b;N++;}}
 for(int i=0;i<NG;i++){M[i]=G[i];nm[i]=ng[i];}
 float g=expf(-.16f/hor),VM=1/(1-g);size_t S=(size_t)N*N;float*V=malloc(4*S),*W=malloc(4*S);unsigned char*K=malloc(S);
 for(int a=0;a<N;a++)for(int b=0;b<N;b++){K[a*(size_t)N+b]=fabsf(X[a]-X[b])<36&&fabsf(Y[a]-Y[b])<34;V[a*(size_t)N+b]=0;}
 for(int s=0;s<sweeps;s++){
  // la proie a bougé, le poursuivant répond
  for(int a=0;a<N;a++){float*w=W+a*(size_t)N;if(nm[a]==1){memcpy(w,V+M[a][0]*(size_t)N,4*N);continue;}
   float*sum=calloc(N,4);for(int j=0;j<N;j++)w[j]=1e9;for(int k=0;k<nm[a];k++){float*r=V+M[a][k]*(size_t)N;for(int j=0;j<N;j++){if(r[j]<w[j])w[j]=r[j];sum[j]+=r[j];}}
   for(int j=0;j<N;j++)w[j]=(1-epc)*w[j]+epc*sum[j]/nm[a];free(sum);}
  float d=0;for(int a=0;a<N;a++){float*w=W+a*(size_t)N,*o=V+a*(size_t)N;unsigned char*kk=K+a*(size_t)N;for(int b=0;b<N;b++){float x;if(kk[b])x=0;else if(nm[b]==1)x=1+g*w[M[b][0]];else{float m=-1,q=0;for(int k=0;k<nm[b];k++){float z=w[M[b][k]];if(z>m)m=z;q+=z;}x=1+g*((1-eps)*m+eps*q/nm[b]);}
    float y=fabsf(x-o[b]);if(y>d)d=y;o[b]=x;}}
  if(s%40==39)fprintf(stderr,"%d écart %.4f\n",s+1,d);if(d<.02)break;}
 // sortie : W[poursuivant au sol][choix de la proie] = temps avant la prise après la meilleure réponse du poursuivant
 int T=NG+NE;unsigned char*O=malloc((size_t)NG*T);for(int a=0;a<NG;a++)for(int b=0;b<T;b++){int j=b<NG?b:E0[b-NG];float x=1e9;for(int k=0;k<nm[a];k++){float z=V[M[a][k]*(size_t)N+j];if(z<x)x=z;}O[a*(size_t)T+b]=(unsigned char)(x/VM*63+.5);}
 fprintf(stderr,"N %d VM %.1f\n",N,VM);f=fopen(v[2],"wb");fwrite(O,1,(size_t)NG*T,f);fclose(f);}