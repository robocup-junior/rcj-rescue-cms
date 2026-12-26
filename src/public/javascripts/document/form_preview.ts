declare const competitionId:string,leagueId:string;
interface PreviewScope extends angular.IScope {currentLang:string;displayLang:string;competition:DocumentCompetition;blocks:DocumentBlock[];notifications:DocumentNotice[];languages:{language:string;enable:boolean}[];answers:string[][];league:LeagueSummary;rangeS(start:number,end:number):number[];save():void;deadline():string|undefined;langContent(data:DocumentLocales,target:DocumentTextKey):{toString():string};langArray(data:DocumentLocales,target:'options'):DocumentLocale['options'];hints(content:string):void;go(path:string):void;uploadFiles(question:DocumentQuestion,file:BrowserUploadFile<{msg:string}>|null,errFiles:UploadValidationError[]):void}
// register the directive with your app module
var app = angular.module('FormPreview', ['ngTouch','ngAnimate', 'ui.bootstrap', 'pascalprecht.translate', 'ngCookies', 'ngQuill', 'ngSanitize', 'ngFileUpload']);

app.constant('NG_QUILL_CONFIG', {
    /*
     * @NOTE: this config/output is not localizable.
     */
    modules: {
      toolbar: [
        ['bold', 'italic', 'underline', 'strike'],        // toggled buttons
        ['blockquote', 'code-block'],
  
        [{ 'header': 1 }, { 'header': 2 }],               // custom button values
        [{ 'list': 'ordered' }, { 'list': 'bullet' }],
        [{ 'script': 'sub' }, { 'script': 'super' }],     // superscript/subscript
        [{ 'indent': '-1' }, { 'indent': '+1' }],         // outdent/indent
        [{ 'direction': 'rtl' }],                         // text direction
  
        [{ 'size': ['small', false, 'large', 'huge'] }],  // custom dropdown
        [{ 'header': [1, 2, 3, 4, 5, 6, false] }],
  
        [{ 'color': [] }, { 'background': [] }],          // dropdown with defaults from theme
        [{ 'font': [] }],
        [{ 'align': [] }],
  
        ['clean'],                                         // remove formatting button
  
        ['link', 'image', 'video']                         // link and image, video
      ],
      imageResize: {
      },
      imageDropAndPaste: {
      }
    },
    theme: 'snow',
    debug: 'warn',
    placeholder: '',
    readOnly: false,
    bounds: document.body,
    scrollContainer: null
  })
  
  app.config([
    'ngQuillConfigProvider',
    'NG_QUILL_CONFIG',
  
    function (ngQuillConfigProvider:{set(config:unknown):void}, NG_QUILL_CONFIG:unknown) {
      ngQuillConfigProvider.set(NG_QUILL_CONFIG)
    }
  ])

// function referenced by the drop target
app.controller('FormPreviewController', ['$scope', '$uibModal', '$log', '$http', '$translate','$sce', 'Upload', '$timeout' , function ($scope: PreviewScope, $uibModal: angular.ui.bootstrap.IModalService, $log: angular.ILogService, $http: angular.IHttpService, $translate: angular.translate.ITranslateService, $sce: angular.ISCEService, Upload: angular.angularFileUpload.IUploadService, $timeout: angular.ITimeoutService) {

    const Toast = Swal.mixin({
        toast: true,
        position: 'top-end',
        showConfirmButton: false,
        timer: 3000
    });
    
    let saved_mes:string|undefined;
    $translate('document.saved').then(function (val) {
        saved_mes = val;
    }, function (translationId) {
    // = translationId;
    });

    let hints_mes:string|undefined;
    $translate('document.form.hints').then(function (val) {
        hints_mes = val;
    }, function (translationId) {
    // = translationId;
    });

    const currentLang = $translate.proposedLanguage() || $translate.use();
    const availableLangs =  $translate.getAvailableLanguageKeys();

    $scope.currentLang = currentLang;
    $scope.displayLang = currentLang;

    $http.get<DocumentCompetition>("/api/competitions/" + competitionId).then(function (response) {
        $scope.competition = response.data
    })

    $http.get<DocumentFormConfig>("/api/competitions/" + competitionId + "/documents/" + leagueId).then(function (response) {
        // None until the league's form is written
        $scope.blocks = response.data.blocks || [];
        $scope.notifications = response.data.notifications || [];
        $scope.languages = response.data.languages || [];

        $scope.answers = [];
        for(let b of $scope.blocks){
            let ba = [];
            for(let q of b.questions){
                if(q.type == "select") ba.push('option0');
                else ba.push('');
            }
            $scope.answers.push(ba);
        }
        
        //Check 1st lang
        for(let l of $scope.languages){
            if(l.language == $scope.displayLang && l.enable) return;
        }

        //Set alternative lang
        for(let l of $scope.languages){
            if(l.enable){
                $scope.displayLang = l.language;
                return;
            }
        }
    })

    $http.get<LeagueSummary>("/api/competitions/leagues/"+leagueId).then(function (response) {
        $scope.league = response.data
    });


    $scope.rangeS =  (start, end) => [...Array((end - start) + 1)].map((_, i) => start + i);
    
    $scope.save = function () {
        Toast.fire({
            type: 'success',
            title: saved_mes
        })
    }


    $scope.deadline = function(){
        if(!$scope.competition) return;
        let deadline = new Date($scope.competition.documents.deadline * 1000);
        let options: Intl.DateTimeFormatOptions = { weekday: "short", year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric",timeZoneName:"long" };
        return(new Intl.DateTimeFormat(navigator.language, options).format(deadline));
    }

    $scope.langContent = function(data, target){
        if(data[target]) return data[target];
        data[target] = $sce.trustAsHtml(data.filter( function( value ) {
            return value.language == $scope.displayLang;        
        })[0][target]);

        return(data[target]!);
    }

    $scope.langArray = function(data, target){
        if(data[target]) return data[target];
        data[target] = data.filter( function( value ) {
            return value.language == $scope.displayLang;        
        })[0][target];
        return(data[target]!);
    }


    $scope.hints = function(content){
        Swal.fire({
            title: hints_mes,
            html: '<div style="text-align:initial;">' + content + '</div>',
            showCloseButton: true,
            showCancelButton: false,
            focusConfirm: true
          })
    }

 
    $scope.go = function (path) {
        window.location.href = path
    }

    $scope.uploadFiles = function(question, file, errFiles) {
        question.f = file;
        question.errFile = errFiles && errFiles[0];
        if(question.errFile){
            Toast.fire({
                type: 'error',
                title: "Error",
                html: question.errFile.$error + ' : ' + question.errFile.$errorParam
            })
        }
        if (file) {
            file.upload = Upload.upload<{msg:string}>({
                method:"POST",
                url: '/',
                data: {file: file}
            });

            file.upload.then(function (response) {
                $timeout(function () {
                    file.result = response.data;
                });
            }, function (response: BrowserHttpError) {
                if (response.status > 0)
                    question.errorMsg = response.status + ': ' + response.data;
            }, function (evt) {
                file.progress = Math.min(100, Math.floor(100.0 *
                                         evt.loaded / evt.total));
            });
        }   
    }
    
    


    

}]);




// Type-only file boundary; the asset builder retains classic-script globals.
export {};
